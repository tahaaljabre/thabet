const service = require('../../main/services/independent-daily.service');
const model = require('../../js/lib/independent-daily');
const { dbGet, dbRun, closeDatabase, waitForDatabaseReady } = require('../../main/services/database');
const rows = () => [
  {id:'system1',group:1,names:{ar:'أول',en:'First'},enabled:true,amount:100.10},
  {id:'system2',group:1,names:{ar:'ثان',en:'Second'},enabled:true,amount:50.20},
  {id:'bank',group:2,names:{ar:'بنك',en:'Bank'},enabled:true,amount:20.30}
];
beforeAll(waitForDatabaseReady);
afterAll(closeDatabase);
beforeEach(async()=>{await dbRun('DELETE FROM independent_daily_vouchers');await dbRun('DELETE FROM independent_daily_numbers');await dbRun('DELETE FROM independent_daily_settings');});
test('subtracts the second group and distinguishes missing cash, zero and positive/negative differences',()=>{
  expect(model.calculate(rows(),null)).toEqual({first:150.3,second:20.3,expected:130,actual:null,difference:null});
  expect(model.calculate(rows(),'')).toHaveProperty('difference',null);
  expect(model.calculate(rows(),0)).toHaveProperty('difference',-130);
  expect(model.calculate(rows(),130)).toHaveProperty('difference',0);
  expect(model.calculate(rows(),140.01)).toHaveProperty('difference',10.01);
  expect(model.calculate(rows(),129.99)).toHaveProperty('difference',-0.01);
  expect(model.statement([{items:rows(),actual:null}])).toMatchObject({actual:null,difference:null,pending:1});
  expect(model.calculate([{...rows()[0],amount:1},{...rows()[2],amount:2}],0)).toHaveProperty('expected',-1);
});
test('validates dates, amounts, names and period bounds',async()=>{
  for(const value of ['2026-02-29','2026-13-01','bad','']) expect(()=>model.date(value)).toThrow();
  expect(model.date('2024-02-29')).toBe('2024-02-29');
  for(const value of [-1,'NaN',Infinity,'1.001','1e3',1000000001]) expect(()=>model.minor(value)).toThrow();
  expect(()=>model.items([{...rows()[0],names:{ar:'',en:'X'}}])).toThrow('idr_invalid_items');
  await expect(service.getStatement('2026-02-01','2026-01-01')).rejects.toThrow('idr_invalid_period');
});
test('persists and reopens vouchers; optimistic revisions prevent duplicates and stale overwrites',async()=>{
  const payload={date:'2026-11-01',items:rows(),actual:null,revision:0};
  const v=await service.saveVoucher(payload);
  expect(v.revision).toBe(1);expect(v.actual).toBeNull();
  expect(await service.getVoucher(payload.date)).toEqual(v);
  await expect(service.saveVoucher(payload)).rejects.toThrow('idr_conflict');
  const results=await Promise.allSettled([service.saveVoucher({...v,actual:140}),service.saveVoucher({...v,actual:120})]);
  expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);
  expect(results.filter(r=>r.status==='rejected')[0].reason.message).toBe('idr_conflict');
  expect((await dbGet('SELECT COUNT(*) AS n FROM independent_daily_vouchers')).n).toBe(1);
  expect((await service.getVoucher(payload.date)).revision).toBe(2);
});
test('settings edits, reordering and disabling never change saved snapshots',async()=>{
  const settings=await service.saveSettings({items:rows(),revision:0});
  const old=await service.saveVoucher({date:'2026-11-01',items:rows(),actual:130,revision:0});
  const changed=[{...rows()[2],names:{ar:'جديد',en:'Renamed'}},{...rows()[0],enabled:false},rows()[1]];
  await service.saveSettings({items:changed,revision:settings.revision});
  expect(await service.getVoucher(old.date)).toEqual(old);
  await expect(service.saveSettings({items:changed,revision:settings.revision})).rejects.toThrow('idr_conflict');
  const next=await service.saveVoucher({date:'2026-11-02',items:changed.filter(r=>r.enabled),actual:0,revision:0});
  expect(next.items.map(i=>i.id)).toEqual(['bank','system2']);
  expect(next.items[0].names.en).toBe('Renamed');
  const updated=await service.saveVoucher({...old,actual:135});
  expect(updated.items).toEqual(old.items);
  await expect(service.saveVoucher({...updated,items:changed})).rejects.toThrow('idr_invalid_items');
});
test('period details and totals include bounds and exclude missing actual from net reconciliation',async()=>{
  for(const [date,actual] of [['2026-10-31',999],['2026-11-01',140],['2026-11-02',null],['2026-11-03',125],['2026-11-04',999]]) await service.saveVoucher({date,items:rows(),actual,revision:0});
  const report=await service.getStatement('2026-11-01','2026-11-03');
  expect(report.vouchers.map(v=>v.date)).toEqual(['2026-11-01','2026-11-02','2026-11-03']);
  expect(report.totals).toEqual({first:450.9,second:60.9,expected:390,actual:265,difference:5,reconciledExpected:260,pending:1,count:3});
  expect((await service.getStatement('2025-01-01','2025-01-31')).vouchers).toEqual([]);
});
test('saving independent data leaves all financial and main settings tables untouched',async()=>{
  const tables=['daily_reports','expenses','BankTransactions','CashGeneralVouchers','JournalEntries','JournalLines','settings'];
  const before=await Promise.all(tables.map(table=>dbGet('SELECT COUNT(*) AS n FROM '+table)));
  await service.saveSettings({items:rows(),revision:0});
  await service.saveVoucher({date:'2026-11-01',items:rows(),actual:140,revision:0});
  const after=await Promise.all(tables.map(table=>dbGet('SELECT COUNT(*) AS n FROM '+table)));
  expect(after).toEqual(before);
});

test('numbers are unique, stable on edits and never reused after deleting and recreating a date',async()=>{
  const payload={date:'2026-11-01',items:rows(),actual:130,revision:0};
  const first=await service.saveVoucher(payload);
  expect(Number.isInteger(first.number)).toBe(true);
  const edited=await service.saveVoucher({...first,actual:135});
  expect(edited.number).toBe(first.number);
  const second=await service.saveVoucher({...payload,date:'2026-11-02'});
  expect(second.number).toBeGreaterThan(first.number);
  await expect(service.deleteVoucher(first)).rejects.toThrow('idr_conflict');
  await service.deleteVoucher(edited);
  expect(await service.getVoucher(first.date)).toBeNull();
  expect((await service.getStatement('2026-11-01','2026-11-02')).totals.count).toBe(1);
  const recreated=await service.saveVoucher(payload);
  expect(recreated.number).toBeGreaterThan(second.number);
  // Even when revisions happen to match, the retired identity cannot overwrite/delete a new voucher.
  await expect(service.saveVoucher({...first,revision:recreated.revision})).rejects.toThrow('idr_conflict');
  await expect(service.deleteVoucher({...first,revision:recreated.revision})).rejects.toThrow('idr_conflict');
  expect((await service.getVoucher(second.date)).number).toBe(second.number);
});
test('upgrading an old database numbers historical vouchers by date without changing their contents',async()=>{
  const { initializeIndependentDailySchema }=require('../../main/services/database/schema/independent-daily');
  const { db }=require('../../main/services/database');
  for(const date of ['2020-02-02','2020-01-01'])await dbRun('INSERT INTO independent_daily_vouchers (report_date,items_json,actual_minor) VALUES (?, ?, ?)',[date,JSON.stringify(rows()),13000]);
  db.serialize(()=>initializeIndependentDailySchema(db));
  // A barrier after schema statements ensures migrations have completed.
  await dbGet('SELECT 1');
  const first=await service.getVoucher('2020-01-01'),second=await service.getVoucher('2020-02-02');
  expect(second.number).toBe(first.number+1);
  expect(first.items).toEqual(rows());
  expect(first.actual).toBe(130);
  db.serialize(()=>initializeIndependentDailySchema(db));await dbGet('SELECT 1');
  expect((await service.getVoucher(first.date)).number).toBe(first.number);
  const third=await service.saveVoucher({date:'2020-03-03',items:rows(),actual:130,revision:0});
  expect(third.number).toBe(second.number+1);
});

test('LINE and Grab affect the first total only, never expected cash, differences or period cash totals',async()=>{
  const entries=[...rows(),
    {id:'line',group:1,names:{ar:'لاين',en:'LINE'},enabled:true,amount:30.15},
    {id:'grab',group:1,names:{ar:'جراب',en:'Grab'},enabled:true,amount:40.25}];
  expect(model.calculate(entries,135)).toEqual({first:220.7,second:20.3,expected:130,actual:135,difference:5});
  const saved=await service.saveVoucher({date:'2026-11-01',items:entries,actual:135,revision:0});
  expect(saved.totals.expected).toBe(130);
  const reordered=entries.slice().reverse().map(i=>({...i,names:{ar:'اسم معدل',en:'Renamed'}}));
  expect(model.calculate(reordered,135).expected).toBe(130);
  const report=await service.getStatement('2026-11-01','2026-11-01');
  expect(report.totals).toMatchObject({first:220.7,expected:130,actual:135,difference:5});
  expect((await service.getVoucher(saved.date)).totals).toEqual(saved.totals);
  const changed=entries.map(i=>['line','grab'].includes(i.id)?{...i,amount:999}:i);
  expect(model.calculate(changed,135)).toMatchObject({expected:130,difference:5});
  expect(model.calculate(entries.filter(i=>i.id!=='system1'),0).expected).toBe(29.9);
});
