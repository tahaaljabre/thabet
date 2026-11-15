// Isolated records: deliberately no financial-year, bank, vault or journal links.
function initializeIndependentDailySchema(db) {
  db.run(`CREATE TABLE IF NOT EXISTS independent_daily_settings (
    id INTEGER PRIMARY KEY CHECK(id = 1), items_json TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS independent_daily_vouchers (
    report_date TEXT PRIMARY KEY NOT NULL, items_json TEXT NOT NULL,
    actual_minor INTEGER, revision INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS independent_daily_numbers (
    voucher_number INTEGER PRIMARY KEY AUTOINCREMENT,
    report_date TEXT UNIQUE NOT NULL
  )`);
  // Existing customer vouchers receive stable numbers in chronological order.
  db.run(`INSERT OR IGNORE INTO independent_daily_numbers (report_date)
    SELECT v.report_date FROM independent_daily_vouchers v
    WHERE NOT EXISTS (SELECT 1 FROM independent_daily_numbers n WHERE n.report_date = v.report_date)
    ORDER BY v.report_date`);
}
module.exports = { initializeIndependentDailySchema };
