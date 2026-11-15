import { saveReport } from './api.js';
import { showToast } from '../../core/notifications.js';
import { state, globals } from './state.js';
import { getActiveChannels, readCustomChannelSales } from './channels.js';

function safeParseFloat(val) {
  if (typeof val === 'number') return val;
  if (!val) return 0;
  const cleaned = val.toString().replace(/[^0-9.-]/g, '');
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? 0 : parsed;
}

export async function handleSaveReport(loadStateForDate) {
  if (state.isClosed) {
    showToast(t('closed_movement_no_edit'), 'warning');
    return;
  }

  const cashierSelect = document.getElementById('select-report-cashier');
  const cashierName = cashierSelect?.value || '';
  const reportDate = document.getElementById('input-report-date').value;
  const yearId = globals.currentYearId;

  if (!cashierName) {
    showToast(t('select_cashier_before_save'), 'warning');
    return;
  }
  if (!reportDate) {
    showToast(t('select_report_date_before_save'), 'warning');
    return;
  }
  if (state.cashierName !== cashierName || state.reportDate !== reportDate || state.year_id !== yearId) {
    showToast(t('sales_data_load_failed'), 'warning');
    return;
  }

  const cashierActual = Number(safeParseFloat(document.getElementById('input-cashier-actual').value)) || 0;
  const sales = {
    cash: Number(safeParseFloat(document.getElementById('input-sales-cash').value)) || 0,
    kbank: Number(safeParseFloat(document.getElementById('input-sales-kbank').value)) || 0,
    grab: Number(safeParseFloat(document.getElementById('input-sales-grab').value)) || 0,
    lineman: Number(safeParseFloat(document.getElementById('input-sales-lineman').value)) || 0,
    krungsri: Number(safeParseFloat(document.getElementById('input-sales-krungsri').value)) || 0
  };
  const activeChannelKeys = new Set(getActiveChannels(globals.appSettings).map(channel => channel.key));
  for (const key of ['kbank', 'grab', 'lineman', 'krungsri']) {
    if (!activeChannelKeys.has(key)) sales[key] = state.sales?.[key] || 0;
  }
  const channelSales = { ...state.channelSales, ...readCustomChannelSales() };

  try {
    const result = await saveReport({
      reportDate, cashierName, year_id: yearId, cashierActual, sales, channelSales,
      cashierUser: document.getElementById('input-cashier-user').value || ''
    });
    if (!result || result.success === false || !result.voucherNumber) {
      throw new Error(result?.error || t('voucher_number_not_returned'));
    }
    showToast(`${t('sales_voucher_saved_prefix')} ${result.voucherNumber} ${t('sales_voucher_saved_suffix')}`, 'success');
    void window.api?.notifyDataChanged?.({ type: 'sales', yearId }).catch(console.error);
    if (cashierSelect.value === cashierName && globals.currentSelectedDate === reportDate && globals.currentYearId === yearId) {
      await loadStateForDate(reportDate);
    }
  } catch (err) {
    console.error('Failed to save report state:', err);
    showToast(t('cashier_reconciliation_save_error'), 'error');
  }
}
