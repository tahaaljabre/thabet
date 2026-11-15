import { state, setState, resetState } from '../state.js';
import * as api from '../api.js';
import * as ui from '../ui.js';
import { getState } from '../../../core/state.js';
import { resetPurchaseEditor, updateTotalAmount } from './draft.js';

let loadSequence = 0;
let loadedYearId = null;
const currentYear = () => getState('currentFiscalYear') || window.currentYearId || 1;

export async function loadStateForDate(dateStr) {
  const yearId = currentYear();
  const sequence = ++loadSequence;
  loadedYearId = null;
  resetState();
  state.reportDate = '';
  resetPurchaseEditor();
  ui.renderDraftTable();
  updateTotalAmount();
  try {
    const reportData = await api.fetchExpensesByDate(dateStr, yearId);
    if (sequence !== loadSequence || dateStr !== ui.getPurchaseReportDate() || yearId !== currentYear()) return;
    if (reportData && Array.isArray(reportData.purchases)) {
      setState(reportData);
      loadedYearId = yearId;
    } else {
      throw new Error(reportData?.error || t('purchases_report_not_loaded'));
    }
    ui.renderDraftTable();
    updateTotalAmount();
  } catch (err) {
    console.error('Failed to load purchases state:', err);
  }
}

export async function loadLedger() {
  try {
    const fromDate = document.getElementById('expenses-print-from')?.value;
    const toDate = document.getElementById('expenses-print-to')?.value;
    
    // Purchases and Expenses share the same database table and endpoints
    const yearId = getState('currentFiscalYear') || 1;
    const ledgerData = await api.fetchExpensesLedger(fromDate, toDate, yearId);
    if (ledgerData && ledgerData.success === false) {
      console.warn("fetchExpensesLedger error:", ledgerData.error);
      ui.renderLedgerTable([]);
    } else {
      ui.renderLedgerTable(ledgerData || []);
    }
  } catch (err) {
    console.error('Failed to load purchases ledger:', err);
  }
}

export async function savePurchasesReport() {
  const dateStr = ui.getPurchaseReportDate();
  const yearId = currentYear();
  if (state.reportDate !== dateStr || loadedYearId !== yearId) {
    alert(t('purchases_report_not_loaded'));
    return;
  }
  if (!state.purchases || state.purchases.length === 0) {
    alert(t('no_purchases_to_save'));
    return;
  }

  if (!dateStr) {
    alert(t('select_date_required'));
    return;
  }

  const saveButton = document.getElementById('btn-save-purchases-report');

  try {
    if (saveButton) saveButton.disabled = true;
    const payload = {
      reportDate: dateStr,
      year_id: yearId,
      purchases: state.purchases.map(item => ({ ...item })),
      expenseVoucherNumber: state.expenseVoucherNumber
    };

    const result = await api.saveExpensesReport(payload);
    if (result && result.success && result.savedPurchasesCount === payload.purchases.length) {
      if (ui.getPurchaseReportDate() === dateStr && currentYear() === yearId) await loadStateForDate(dateStr);
      void window.api?.notifyDataChanged?.({ type: 'purchases', yearId }).catch(console.error);
      await loadLedger();
      alert(t('save_success'));
    } else {
      throw new Error(result?.error || t('save_failed'));
    }
  } catch (err) {
    console.error('Save error:', err);
    alert(t('save_failed'));
  } finally {
    if (saveButton) saveButton.disabled = false;
  }
}

export async function editLedgerEntry(dateStr) {
  ui.setPurchaseReportDate(dateStr);
  await loadStateForDate(dateStr);
  
  const formSection = document.getElementById('tab-purchases');
  if (formSection) formSection.scrollIntoView({ behavior: 'smooth' });
}

export async function deleteLedgerEntry(dateStr) {
  if (deleteLedgerEntry.inProgress) return;
  deleteLedgerEntry.inProgress = true;
  try {
  const confirmMsg = t('confirm_delete_daily_purchases');
  const confirmed = await window.api.confirmDialog(confirmMsg);
  if (!confirmed) return;
  
  try {
    const yearId = getState('currentFiscalYear') || 1;
    const res = await api.removeDailyExpenses(dateStr, yearId);
    
    if (res && res.success) {
      void window.api?.notifyDataChanged?.({ type: 'purchases', yearId }).catch(console.error);
      if (ui.getPurchaseReportDate() === dateStr) {
        await loadStateForDate(dateStr);
      }
      await loadLedger();
    } else {
      alert(t('delete_failed'));
    }
  } catch (err) {
    console.error('Delete error:', err);
    alert(t('delete_failed'));
  }
  } finally {
    deleteLedgerEntry.inProgress = false;
  }
}

// Reuse print functions from existing print logic

export async function initializeModule() {
  const today = window.formatDateForInput ? window.formatDateForInput(new Date()) : new Date().toISOString().split('T')[0];
  ui.setPurchaseReportDate(today);
  
  const yearId = window.currentYearId || getState('currentFiscalYear') || 1;
  const banks = await api.fetchBankAccounts(yearId);
  ui.populateAccountsDropdown(banks);
  
  await loadStateForDate(today);
  await loadLedger();
}

export async function handleVoucherSearch() {
  const inputSearch = document.getElementById('expenses-voucher-search-input');
  if (!inputSearch) return;
  const val = inputSearch.value.trim();
  if (!val) {
    await loadLedger();
    return;
  }
  
  const yearId = currentYear();
  const match = await window.api.getExpenseReportByVoucherNumber(val, yearId);
  if (match && match.report_date) {
    const searchResult = await api.fetchExpensesLedger(match.report_date, match.report_date, yearId);
    ui.renderLedgerTable(searchResult);
  } else {
    ui.renderLedgerTable([]);
  }
}
