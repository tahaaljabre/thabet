import { api } from './api.js';
import { template, voucherForm, settingsRows, statementReport, day, money, status, setCompany, companyHeader, voucherNumber, voucherList } from './ui.js';
import { previewReport, printPreview, refreshPreview } from './print.js';
import { initializeExportSystem } from '../../export/index.js';
const model = window.IndependentDaily;
const el = id => document.getElementById(id);
let settings, draft, report = null, editing = null, dirty = false, busy = false;
let pendingDeletion = null;
const clone = value => JSON.parse(JSON.stringify(value));
const today = () => { const now = new Date(); return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-'); };
function message(key, settingsMessage=false) { el(settingsMessage ? 'dr-settings-message' : 'dr-message').textContent = t(key); }
function stateLabel(key) { el('dr-state').textContent = t(key || (dirty ? 'idr_unsaved' : draft?.revision ? 'idr_existing' : 'idr_new')); }
function readDraft() {
  if (!draft) return;
  document.querySelectorAll('[data-amount]').forEach(input => { draft.items[Number(input.dataset.amount)].amount = input.value; });
  draft.actual = el('dr-actual').value;
}
function updateTotals() {
  try {
    const c = model.calculate(draft.items,draft.actual);
    el('dr-total-1').textContent = money(c.first); el('dr-total-2').textContent = money(c.second);
    el('dr-expected').textContent = money(c.expected);
    el('dr-difference-box').hidden = c.difference === null;
    el('dr-difference').textContent = c.difference === null ? '' : money(c.difference);
    el('dr-status').textContent = c.difference === null ? '' : status(c.difference);
    el('dr-difference-box').dataset.status = c.difference > 0 ? 'surplus' : c.difference < 0 ? 'shortage' : 'match';
  } catch (error) {
    el('dr-difference-box').hidden = true;
    for (const id of ['dr-total-1','dr-total-2','dr-expected']) el(id).textContent = '—';
  }
}
function setView(view) {
  el('dr-workspace').dataset.view=view;
  for(const key of ['voucher','statement']) {
    const button=el('dr-view-'+key);button.classList.toggle('active',key===view);button.setAttribute('aria-pressed',String(key===view));
  }
  const title=el('dr-workspace-title');title.dataset.i18n=view==='voucher'?'idr_voucher_page':'idr_statement';title.textContent=t(title.dataset.i18n);
}
function renderStatement() {
  el('dr-statement').innerHTML=statementReport(report);
  el('dr-voucher-list').innerHTML=voucherList(report);
  el('dr-list-count').textContent=String(report.vouchers.length);
  highlightVoucher();
}
function highlightVoucher() {
  document.querySelectorAll('[data-saved-date]').forEach(row=>row.classList.toggle('selected',row.dataset.savedDate===draft?.date));
}
function renderVoucher() {
  highlightVoucher();
  el('dr-paper-number').textContent=voucherNumber(draft);
  el('dr-paper-date').textContent=draft.date;
  el('dr-paper-day').textContent=day(draft.date);
  el('dr-number').textContent = voucherNumber(draft);
  el('dr-date').value = draft.date;
  el('dr-day').textContent = day(draft.date);
  el('dr-voucher').innerHTML = voucherForm(draft);
  window.applyTranslations(el('dr-voucher'));
  stateLabel(); updateTotals();
}
async function discard() { return !dirty || await window.api.confirmDialog(t('idr_discard')); }
async function loadDate(date) {
  model.date(date);
  if (!await discard()) { el('dr-date').value = draft.date; return; }
  const saved = await api.voucher(date);
  settings = await api.settings();
  if (!settings.items) {
    const items = model.defaults.map(([id,group,key]) => ({id,group,names:{ar:window.locales.ar[key],en:window.locales.en[key]},enabled:true}));
    try { settings = await api.saveSettings({items,revision:0}); }
    catch(error) { if(error.message !== 'idr_conflict') throw error; settings = await api.settings(); }
  }
  draft = saved || {date,items:settings.items.filter(i=>i.enabled).map(i=>({...clone(i),amount:''})),actual:null,revision:0};
  dirty = false; setView('voucher'); renderVoucher();
  el('dr-workspace').scrollTo({top:0,behavior:'instant'});
}
async function showStatement() {
  const start = el('dr-from').value, end = el('dr-to').value;
  model.date(start); model.date(end); if(start>end) model.fail('idr_invalid_period');
  report = await api.statement(start,end);
  renderStatement();
  el('dr-print-statement').disabled = false;
}
async function guarded(action, settingsMessage=false) {
  if (busy) return;
  busy = true;
  const controls = [...document.querySelectorAll('button,input')].map(control=>[control,control.disabled]);
  controls.forEach(([control])=>control.disabled=true);
  try { await action(); }
  catch(error) { message(error.message?.startsWith('idr_') ? error.message : 'idr_error',settingsMessage); }
  finally {
    busy=false; controls.forEach(([control,disabled])=>{ if(control.isConnected) control.disabled=disabled; });
    el('dr-print-statement').disabled = !report;
  }
}
async function loadCompany() {
  const company=await api.company();
  setCompany(company);
  el('dr-entry-footer').textContent=company?.companyName || '';
  el('dr-company').innerHTML = companyHeader();
}
async function openPreview(voucher, statement) {
  await loadCompany();
  previewReport(voucher, statement);
}
function renderSettings() { el('dr-settings-items').innerHTML = settingsRows(editing.items); }
function readSettings() {
  document.querySelectorAll('[data-setting]').forEach(input => { editing.items[Number(input.dataset.setting)].names[input.dataset.lang] = input.value; });
  document.querySelectorAll('[data-enabled]').forEach(input => { editing.items[Number(input.dataset.enabled)].enabled = input.checked; });
}
function translate() {
  document.title = t('idr_title');
  window.applyTranslations();
  if(draft) { readDraft(); renderVoucher(); }
  if(report) renderStatement();
  if(editing) { readSettings(); renderSettings(); }
  el('dr-company').innerHTML = companyHeader();
  refreshPreview();
}
function bindEvents() {
  el('dr-view-voucher').addEventListener('click',()=>setView('voucher'));
  el('dr-view-statement').addEventListener('click',()=>setView('statement'));
  el('dr-language').addEventListener('click',()=> {
    const language = window.currentLang()==='en'?'ar':'en';
    localStorage.setItem('thabit_independent_daily_language',language); window.setLanguage(language);
  });
  window.addEventListener('languageChanged',translate);
  el('dr-open').addEventListener('click',()=>guarded(()=>loadDate(el('dr-date').value)));
  el('dr-date').addEventListener('change',()=>guarded(async()=>{try{await loadDate(el('dr-date').value);}catch(error){el('dr-date').value=draft?.date || today();throw error;}}));
  el('dr-voucher').addEventListener('input',()=>{readDraft();dirty=true;stateLabel();updateTotals();});
  el('dr-save').addEventListener('click',()=>guarded(async()=>{
    readDraft();model.calculate(draft.items,draft.actual);
    draft = await api.save(draft);dirty=false;renderVoucher();message('idr_saved');
    const start=el('dr-from').value,end=el('dr-to').value;
    if(start && end && start<=end) await showStatement();
  }));
  el('dr-show').addEventListener('click',()=>guarded(async()=>{await showStatement();setView('statement');}));
  for (const id of ['dr-from','dr-to']) el(id).addEventListener('change',()=>{report=null;el('dr-statement').replaceChildren();el('dr-voucher-list').replaceChildren();el('dr-list-count').textContent='0';el('dr-print-statement').disabled=true;void guarded(showStatement);});
  const onVoucherAction=event=>{
    const button=event.target.closest('[data-voucher-action], [data-open-date]');if(!button)return;
    void guarded(async()=>{
      const date=button.dataset.date || button.dataset.openDate;
      const action=button.dataset.voucherAction || 'edit';
      if(action==='edit') { await loadDate(date); el('dr-workspace').scrollTo({top:0,behavior:'smooth'}); }
      else if(action==='preview') { const voucher=await api.voucher(date);if(!voucher)model.fail('idr_missing');await openPreview(voucher,null); }
      else if(action==='delete') {
        if(draft?.date===date && !await discard())return;
        pendingDeletion=report.vouchers.find(v=>v.date===date);
        el('dr-delete-ref').textContent=t('idr_number')+': '+voucherNumber(pendingDeletion)+' · '+date;
        el('dr-delete-message').textContent='';el('dr-delete-dialog').showModal();
      }
    });
  };
  el('dr-statement').addEventListener('click',onVoucherAction);
  el('dr-voucher-list').addEventListener('click',onVoucherAction);
  el('dr-cancel-delete').addEventListener('click',()=>{pendingDeletion=null;el('dr-delete-dialog').close();});
  el('dr-delete-dialog').addEventListener('cancel',()=>{pendingDeletion=null;});
  el('dr-confirm-delete').addEventListener('click',()=>guarded(async()=>{
    if(!pendingDeletion)return;
    try {
      const date=pendingDeletion.date;await api.remove({date,revision:pendingDeletion.revision,number:pendingDeletion.number});
      pendingDeletion=null;el('dr-delete-dialog').close();
      if(draft?.date===date){dirty=false;await loadDate(date);}
      await showStatement();message('idr_deleted');
    } catch(error) {el('dr-delete-message').textContent=t(error.message?.startsWith('idr_') ? error.message : 'idr_error');}
  }));
  el('dr-close-preview').addEventListener('click',()=>el('dr-preview').close());
  el('dr-confirm-print').addEventListener('click',()=>guarded(printPreview));
  el('dr-print-voucher').addEventListener('click',()=>guarded(async()=>{readDraft();model.calculate(draft.items,draft.actual);await openPreview(draft,null);}));
  el('dr-print-statement').addEventListener('click',()=>guarded(async()=>{if(report){await showStatement();await openPreview(null,report);}}));
  el('dr-settings').addEventListener('click',()=>guarded(async()=>{settings=await api.settings();editing=clone(settings);renderSettings();el('dr-settings-message').textContent='';el('dr-dialog').showModal();}));
  el('dr-cancel-settings').addEventListener('click',()=>{el('dr-dialog').close();editing=null;});
  el('dr-dialog').addEventListener('cancel',()=>{editing=null;});
  for(const group of [1,2]) el('dr-add'+group).addEventListener('click',()=>{
    readSettings();if(editing.items.length>=100){message('idr_invalid_items',true);return;}
    editing.items.push({id:crypto.randomUUID(),group,names:{ar:'',en:''},enabled:true});renderSettings();
  });
  el('dr-settings-items').addEventListener('click',event=>{
    const button=event.target.closest('[data-move]');if(!button)return;
    readSettings();const index=Number(button.dataset.move),delta=Number(button.dataset.delta),item=editing.items[index];
    let next=index+delta;while(next>=0&&next<editing.items.length&&editing.items[next].group!==item.group)next+=delta;
    if(next>=0&&next<editing.items.length){[editing.items[index],editing.items[next]]=[editing.items[next],editing.items[index]];renderSettings();}
  });
  el('dr-save-settings').addEventListener('click',()=>guarded(async()=>{
    readSettings();model.items(editing.items);settings=await api.saveSettings(editing);
    editing=null;el('dr-dialog').close();message('idr_settings_saved');
  },true));
}
async function start() {
  initializeExportSystem();
  document.getElementById('daily-root').innerHTML=template();
  window.setLanguage(localStorage.getItem('thabit_independent_daily_language')==='en'?'en':'ar');
  bindEvents();document.title=t('idr_title');
  el('dr-from').value=today().slice(0,8)+'01';el('dr-to').value=today();
  await guarded(async()=>{await loadCompany();await loadDate(today());await showStatement();});
}
void start();
