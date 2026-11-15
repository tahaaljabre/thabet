async function executeYearEndClosing() {
  if (executeYearEndClosing.inProgress) return;
  const yearId = window.currentYearId;
  const nextYearName = String(Number(window.currentYearName) + 1);
  const partners = partnersList.map(partner => ({ ...partner }));
  const totalPct = partners.reduce((sum, partner) => sum + Number(partner.percentage), 0);
  if (Math.abs(totalPct - 100) > 0.000001) return alert(t('err_distribute_100_pct'));

  executeYearEndClosing.inProgress = true;
  try {
    if (!await window.api.confirmDialog(t('confirm_execute_closing'))) return;
    const result = await window.api.closeFinancialYear(yearId, nextYearName, partners);
    if (!result?.success) throw new Error(result?.error || t('err_execute_closing'));
    alert(t('msg_year_closed_success') + nextYearName);
    window.location.reload();
  } catch (err) {
    const messages = {
      FIN_ALL_MONTHS_MUST_BE_CLOSED: 'monthly_error_all_months_required',
      FIN_NEGATIVE_BANK_BALANCE: 'negative_balance_closing_error',
      FIN_YEAR_HAS_LATER_TRANSACTIONS: 'closing_later_transactions'
    };
    const code = Object.keys(messages).find(key => err.message.includes(key));
    alert(code ? t(messages[code]) : t('err_execute_closing') + err.message);
  } finally {
    executeYearEndClosing.inProgress = false;
  }
}

// Partner Statement of Account
async function reopenActiveYear() {
  if (await window.api.confirmDialog(t('confirm_reopen_year'))) {
    try {
      const res = await window.api.reopenFinancialYear(window.currentYearId);
      if (res.success) {
        alert(t('msg_year_reopened'));

        // Reload list of years
        const years = await window.api.getFinancialYears();
        window.financialYears = years;
        const optionsHtml = years.map(y => `<option value="${y.YearID}">${y.YearName}${y.IsClosed ? ` (${t('closed_year_suffix')})` : ''}</option>`).join('');
        document.getElementById('select-financial-year').innerHTML = optionsHtml;
        document.getElementById('header-year-select').innerHTML = optionsHtml;

        document.getElementById('select-financial-year').value = window.currentYearId;
        document.getElementById('header-year-select').value = window.currentYearId;

        if (typeof window.dispatchEvent === 'function') window.dispatchEvent(new Event('stateChanged'));
      }
    } catch (err) {
      alert(err.message.includes('FIN_YEAR_REOPEN_HAS_SUCCESSOR')
        ? t('closing_reopen_has_successor')
        : t('err_prefix') + err.message);
    }
  }
}
window.reopenActiveYear = reopenActiveYear;
