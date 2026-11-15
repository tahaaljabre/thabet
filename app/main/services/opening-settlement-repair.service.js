const { dbAll, dbGet } = require('./database');
const { withTransaction } = require('./database/transaction');
const { getAppSettings, saveAppSettings } = require('./system/settings');
const { isHadramoutCompany } = require('./opening-settlement');

const settlementDate = '2026-07-01';

async function repairOpeningSettlement() {
  return withTransaction(async () => {
    const settings = await getAppSettings();
    if (!isHadramoutCompany(settings)) return;

    // Match the imported settlement by its saved channel totals and first report date.
    const year = await dbGet(`
      SELECT d.year_id AS yearId
      FROM daily_reports d JOIN FinancialYears y ON y.YearID = d.year_id
      WHERE y.YearName = '2026' AND COALESCE(d.is_voided, 0) = 0
      GROUP BY d.year_id
      HAVING MIN(d.report_date) = ?
         AND SUM(CASE WHEN d.report_date = ? THEN ROUND(d.cash_sales * 100) END) = 883099110
         AND SUM(CASE WHEN d.report_date = ? THEN ROUND(d.kbank * 100) END) = 255500600
         AND SUM(CASE WHEN d.report_date = ? THEN ROUND(d.grab * 100) END) = 165175983
         AND SUM(CASE WHEN d.report_date = ? THEN ROUND(d.lineman * 100) END) = 7414100
         AND SUM(CASE WHEN d.report_date = ? THEN ROUND(d.krungsri * 100) END) = 192147821
    `, Array(6).fill(settlementDate));
    if (!year) return;

    const { yearId } = year;
    const configuredDate = settings.openingSettlementDates?.[yearId];
    if (configuredDate && configuredDate !== settlementDate) return;
    const commissions = await dbAll(`
      SELECT description, CAST(ROUND(amount * 100) AS INTEGER) AS cents
      FROM BankTransactions
      WHERE year_id = ? AND tx_date = ? AND tx_type = 'Withdrawal'
        AND reference_type = 'commission' AND reference_id IS NULL
        AND COALESCE(is_voided, 0) = 0
    `, [yearId, settlementDate]);
    const expected = new Map([
      ['عمولة مبيعات GrabFood (35%)', 57811594],
      ['عمولة مبيعات LineMan (32.1%)', 2379926]
    ]);
    for (const { description, cents } of commissions) {
      if (expected.get(description) !== cents) return;
      expected.delete(description);
    }
    if (configuredDate === settlementDate && commissions.length === 0) return;

    await saveAppSettings({ ...settings, openingSettlementChange: { yearId, date: settlementDate } });
  }, { immediate: true });
}

module.exports = { repairOpeningSettlement };
