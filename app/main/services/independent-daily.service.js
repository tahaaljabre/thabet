const { dbGet, dbAll, dbRun } = require('./database');
const { withTransaction } = require('./database/transaction');
const model = require('../../js/lib/independent-daily');
function decode(row) {
  if (!row) return null;
  const voucher = { number: row.voucher_number, date: row.report_date, items: JSON.parse(row.items_json), actual: row.actual_minor === null ? null : row.actual_minor / 100, revision: row.revision };
  return { ...voucher, totals: model.calculate(voucher.items, voucher.actual) };
}
async function getSettings() {
  const row = await dbGet('SELECT * FROM independent_daily_settings WHERE id = 1');
  return row ? { items: JSON.parse(row.items_json), revision:row.revision } : { items:null, revision:0 };
}
async function saveSettings(payload) {
  const items = model.items(payload.items);
  return withTransaction(async () => {
    const old = await getSettings();
    if (old.revision !== payload.revision) model.fail('idr_conflict');
    await dbRun('INSERT INTO independent_daily_settings (id, items_json, revision) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET items_json=excluded.items_json, revision=excluded.revision', [JSON.stringify(items), old.revision+1]);
    return { items, revision:old.revision+1 };
  }, { immediate:true });
}
async function getVoucher(date) {
  model.date(date);
  return decode(await dbGet('SELECT v.*, n.voucher_number FROM independent_daily_vouchers v JOIN independent_daily_numbers n ON n.report_date = v.report_date WHERE v.report_date = ?', [date]));
}
async function saveVoucher(payload) {
  const date = model.date(payload.date);
  const validated = model.items(payload.items);
  const actual = model.minor(payload.actual, true);
  return withTransaction(async () => {
    const old = await getVoucher(date);
    if ((old?.revision || 0) !== payload.revision) model.fail(old ? 'idr_conflict' : 'idr_missing');
    if (old && old.number !== payload.number) model.fail('idr_conflict');
    // Saved names and order are immutable snapshots; settings only apply to new dates.
    let rows;
    if (old) {
      if (JSON.stringify(validated) !== JSON.stringify(old.items.map(({amount, ...item}) => item))) model.fail('idr_invalid_items');
      rows = old.items.map((item,i) => ({ ...item, amount:model.minor(payload.items[i].amount)/100 }));
    } else {
      const settings = await getSettings();
      if (settings.items && JSON.stringify(validated) !== JSON.stringify(settings.items.filter(i => i.enabled))) model.fail('idr_settings_changed');
      rows = validated.map((item,i) => ({...item, amount:model.minor(payload.items[i].amount)/100}));
    }
    if (!old) await dbRun('INSERT INTO independent_daily_numbers (report_date) VALUES (?)', [date]);
    await dbRun('INSERT INTO independent_daily_vouchers (report_date, items_json, actual_minor, revision) VALUES (?, ?, ?, ?) ON CONFLICT(report_date) DO UPDATE SET items_json=excluded.items_json, actual_minor=excluded.actual_minor, revision=excluded.revision, updated_at=CURRENT_TIMESTAMP', [date,JSON.stringify(rows),actual,(old?.revision || 0)+1]);
    return getVoucher(date);
  }, { immediate:true });
}
async function getStatement(start,end) {
  model.date(start); model.date(end);
  if (start > end) model.fail('idr_invalid_period');
  const vouchers = (await dbAll('SELECT v.*, n.voucher_number FROM independent_daily_vouchers v JOIN independent_daily_numbers n ON n.report_date = v.report_date WHERE v.report_date BETWEEN ? AND ? ORDER BY v.report_date', [start,end])).map(decode);
  return { start,end,vouchers,totals:model.statement(vouchers) };
}
async function deleteVoucher(payload) {
  const date = model.date(payload.date);
  return withTransaction(async () => {
    const old = await getVoucher(date);
    if (!old) model.fail('idr_missing');
    if (old.revision !== payload.revision || old.number !== payload.number) model.fail('idr_conflict');
    await dbRun('DELETE FROM independent_daily_vouchers WHERE report_date = ?', [date]);
    // AUTOINCREMENT keeps retired numbers from ever being reused.
    await dbRun('DELETE FROM independent_daily_numbers WHERE report_date = ?', [date]);
    return { date, number:old.number };
  }, { immediate:true });
}
module.exports = { getSettings, saveSettings, getVoucher, saveVoucher, getStatement, deleteVoucher };
