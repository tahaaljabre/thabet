const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  deleteIndependentDailyVoucher: (payload) => ipcRenderer.invoke('idr-delete-voucher', payload),
  independentDailySettings: () => ipcRenderer.invoke('idr-settings'),
  saveIndependentDailySettings: (payload) => ipcRenderer.invoke('idr-save-settings', payload),
  independentDailyVoucher: (date) => ipcRenderer.invoke('idr-voucher', date),
  saveIndependentDailyVoucher: (payload) => ipcRenderer.invoke('idr-save-voucher', payload),
  independentDailyStatement: (start,end) => ipcRenderer.invoke('idr-statement', start,end),
  onFunctionShortcut: (callback) => {
    const listener = (_event, key) => callback(key);
    ipcRenderer.on('app-function-shortcut', listener);
    return () => ipcRenderer.removeListener('app-function-shortcut', listener);
  },
  getReportState: (dateStr, cashierName, yearId) => ipcRenderer.invoke('get-report-state', dateStr, cashierName, yearId),
  getHomeActivity: (yearId, date) => ipcRenderer.invoke('get-home-activity', yearId, date),
  getReportByVoucherNumber: (voucherNum, yearId) => ipcRenderer.invoke('get-report-by-voucher', voucherNum, yearId),
  saveReportState: (state) => ipcRenderer.invoke('save-report-state', state),
  getAllPartners: (yearId) => ipcRenderer.invoke('get-all-partners', yearId),
  savePartner: (partner) => ipcRenderer.invoke('save-partner', partner),
    getSettingsPartners: () => ipcRenderer.invoke('get-settings-partners'),
    updatePartner: (data) => ipcRenderer.invoke('update-partner', data),
    deletePartner: (name) => ipcRenderer.invoke('delete-partner', name),

  getCashiers: () => ipcRenderer.invoke('get-cashiers'),
  saveCashier: (cashier) => ipcRenderer.invoke('save-cashier', cashier),
  deleteCashier: (id) => ipcRenderer.invoke('delete-cashier', id),
  getCashierReports: (cashierName, yearId) => ipcRenderer.invoke('get-cashier-reports', cashierName, yearId),
  deleteDailyReport: (reportDate, cashierName, yearId) => ipcRenderer.invoke('delete-daily-report', reportDate, cashierName, yearId),
  printVoucher: () => ipcRenderer.invoke('print-voucher'),
  importLegacyData: (jsonString) => ipcRenderer.invoke('import-legacy-data', jsonString),
  getVaultReports: (start, end, yearId, includeCashSummary) => ipcRenderer.invoke('get-vault-reports', start, end, yearId, includeCashSummary),
  closeVaultPeriod: (start, end, yearId) => ipcRenderer.invoke('close-vault-period', start, end, yearId),
  printToPDF: () => ipcRenderer.invoke('print-to-pdf'),
  printHtmlToPDF: (html, pageSize) => ipcRenderer.invoke('print-html-to-pdf', html, pageSize),
  exportExcelReport: (spec) => ipcRenderer.invoke('export-excel-report', spec),
  backupDB: () => ipcRenderer.invoke('backup-db'),
  restoreDB: () => ipcRenderer.invoke('restore-db'),
  uploadCloudBackup: () => ipcRenderer.invoke('upload-cloud-backup'),
  listCloudBackups: () => ipcRenderer.invoke('list-cloud-backups'),
  restoreCloudBackup: (fileId) => ipcRenderer.invoke('restore-cloud-backup', fileId),
  getCloudStatus: () => ipcRenderer.invoke('get-cloud-status'),
  disconnectCloud: () => ipcRenderer.invoke('disconnect-cloud'),
  checkUsersCount: () => ipcRenderer.invoke('check-users-count'),
  getLoginUsernames: () => ipcRenderer.invoke('get-login-usernames'),
  createUser: (username, password, role, permissions) => ipcRenderer.invoke('create-user', username, password, role, permissions),
  updateUser: (id, username, password, permissions) => ipcRenderer.invoke('update-user', id, username, password, permissions),
  loginUser: (username, password) => ipcRenderer.invoke('login-user', username, password),
  getUsers: () => ipcRenderer.invoke('get-users'),
  deleteUser: (id) => ipcRenderer.invoke('delete-user', id),
  clearAllData: () => ipcRenderer.invoke('clear-all-data'),
  getDashboardStats: (start, end, yearId, cashierName) => ipcRenderer.invoke('get-dashboard-stats', start, end, yearId, cashierName),
  getTrialBalance: (filters) => ipcRenderer.invoke('get-trial-balance', filters),
  getGeneralLedger: (filters) => ipcRenderer.invoke('get-general-ledger', filters),
  getLedgerAccounts: (yearId) => ipcRenderer.invoke('get-ledger-accounts', yearId),
  unlockVaultPeriod: (start, end, yearId) => ipcRenderer.invoke('unlock-vault-period', start, end, yearId),
  
  getEmployees: (yearId) => ipcRenderer.invoke('get-employees', yearId),
  getEmployeeCategories: () => ipcRenderer.invoke('get-employee-categories'),
  saveEmployeeCategory: (category) => ipcRenderer.invoke('save-employee-category', category),
  deleteEmployeeCategory: (id) => ipcRenderer.invoke('delete-employee-category', id),
  getEmployeePhoto: (empId) => ipcRenderer.invoke('get-employee-photo', empId),
  getAllEmployeesStatement: (start, end, yearId, categoryId) => ipcRenderer.invoke('get-all-employees-statement', start, end, yearId, categoryId),
  getDetailedEmployeeStatement: (empId, start, end, yearId) => ipcRenderer.invoke('get-detailed-employee-statement', empId, start, end, yearId),
  saveEmployee: (emp) => ipcRenderer.invoke('save-employee', emp),
  getEmployeeSalaryHistory: (empId) => ipcRenderer.invoke('get-employee-salary-history', empId),
  addEmployeeSalaryChange: (empId, salary, effectiveDate) => ipcRenderer.invoke('add-employee-salary-change', empId, salary, effectiveDate),
  deleteEmployeeSalaryChange: (id) => ipcRenderer.invoke('delete-employee-salary-change', id),
  deleteEmployee: (id) => ipcRenderer.invoke('delete-employee', id),
  getEmployeeTransactions: (empId, yearId) => ipcRenderer.invoke('get-employee-transactions', empId, yearId),
  getEmployeeTransactionById: (id) => ipcRenderer.invoke('get-employee-transaction-by-id', id),
  saveEmployeeTransaction: (tx) => ipcRenderer.invoke('save-employee-transaction', tx),
  deleteEmployeeTransaction: (id) => ipcRenderer.invoke('delete-employee-transaction', id),
  canDisburseSalaryOnDate: (employeeId, txDate, yearId) => ipcRenderer.invoke('can-disburse-salary-on-date', employeeId, txDate, yearId),
  getSalaryAccrualDay: () => ipcRenderer.invoke('get-salary-accrual-day'),
  
  getSuppliers: (yearId) => ipcRenderer.invoke('get-suppliers', yearId),
  getAllSuppliersStatement: (start, end, yearId) => ipcRenderer.invoke('get-all-suppliers-statement', start, end, yearId),
  saveSupplier: (sup) => ipcRenderer.invoke('save-supplier', sup),
  deleteSupplier: (id) => ipcRenderer.invoke('delete-supplier', id),
  getSupplierTransactions: (supId, yearId) => ipcRenderer.invoke('get-supplier-transactions', supId, yearId),
  getSupplierTransactionByVoucher: (voucherNo, yearId) => ipcRenderer.invoke('get-supplier-transaction-by-voucher', voucherNo, yearId),
  saveSupplierTransaction: (tx) => ipcRenderer.invoke('save-supplier-transaction', tx),
  deleteSupplierTransaction: (id) => ipcRenderer.invoke('delete-supplier-transaction', id),
 
  archiveItem: (type, id, state) => ipcRenderer.invoke('archive-item', { type, id, state }),
  getArchivedEmployees: () => ipcRenderer.invoke('get-archived-employees'),
  getArchivedSuppliers: () => ipcRenderer.invoke('get-archived-suppliers'),
  getArchivedEmployeeTransactions: () => ipcRenderer.invoke('get-archived-employee-transactions'),
  getArchivedSupplierTransactions: () => ipcRenderer.invoke('get-archived-supplier-transactions'),
  
  getExpensesLedger: (start, end, yearId) => ipcRenderer.invoke('get-expenses-ledger', start, end, yearId),
  getExpensesByDate: (reportDate, yearId) => ipcRenderer.invoke('get-expenses-by-date', reportDate, yearId),
  saveExpensesReport: (payload) => ipcRenderer.invoke('save-expenses-report', payload),
  deleteDailyExpenses: (reportDate, yearId) => ipcRenderer.invoke('delete-daily-expenses', reportDate, yearId),
  getExpensesByDateRange: (start, end, yearId) => ipcRenderer.invoke('get-expenses-by-date-range', start, end, yearId),
  getExpenseReportByVoucherNumber: (voucherNum, yearId) => ipcRenderer.invoke('get-expense-by-voucher', voucherNum, yearId),
  
  getAppSettings: () => ipcRenderer.invoke('get-app-settings'),
  saveAppSettings: (settings) => ipcRenderer.invoke('save-app-settings', settings),
  
  confirmDialog: (msg) => ipcRenderer.invoke('show-confirm', msg),
 
  // New features
  getBankAccounts: (yearId) => ipcRenderer.invoke('get-bank-accounts', yearId),
  saveBankAccount: (acc) => ipcRenderer.invoke('save-bank-account', acc),
  deleteBankAccount: (id) => ipcRenderer.invoke('delete-bank-account', id),
  getBankSalesMappings: (yearId) => ipcRenderer.invoke('get-bank-sales-mappings', yearId),
  saveBankSalesMappings: (mappings, yearId) => ipcRenderer.invoke('save-bank-sales-mappings', mappings, yearId),
  getBankTransactions: (yearId, options) => ipcRenderer.invoke('get-bank-transactions', yearId, options),
  saveBankTransaction: (tx) => ipcRenderer.invoke('save-bank-transaction', tx),
  deleteBankTransaction: (id) => ipcRenderer.invoke('delete-bank-transaction', id),
  previewBankStatement: () => ipcRenderer.invoke('preview-bank-statement'),
  importBankStatement: (payload) => ipcRenderer.invoke('import-bank-statement', payload),
  listBankReconciliations: (yearId, bankId) => ipcRenderer.invoke('list-bank-reconciliations', yearId, bankId),
  getBankReconciliation: (id) => ipcRenderer.invoke('get-bank-reconciliation', id),
  matchBankStatementLine: (lineId, sourceType, sourceId) => ipcRenderer.invoke('match-bank-statement-line', lineId, sourceType, sourceId),
  getBankLineCandidates: (lineId) => ipcRenderer.invoke('get-bank-line-candidates', lineId),
  ignoreBankStatementLine: (lineId, note) => ipcRenderer.invoke('ignore-bank-statement-line', lineId, note),
  adjustBankStatementLine: (lineId, category) => ipcRenderer.invoke('adjust-bank-statement-line', lineId, category),
  approveBankReconciliation: (id) => ipcRenderer.invoke('approve-bank-reconciliation', id),
  
  reopenFinancialYear: (yearId) => ipcRenderer.invoke('reopen-financial-year', yearId),
  saveClosingPartners: (yearId, partners) => ipcRenderer.invoke('save-closing-partners', yearId, partners),
  getClosingPartners: (yearId) => ipcRenderer.invoke('get-closing-partners', yearId),
  getFinancialYears: () => ipcRenderer.invoke('get-financial-years'),
  createFinancialYear: (name) => ipcRenderer.invoke('create-financial-year', name),
  closeFinancialYear: (yearId, newYearName, partners) => ipcRenderer.invoke('close-financial-year', yearId, newYearName, partners),
  getGeneralVouchers: (yearId) => ipcRenderer.invoke('get-general-vouchers', yearId),
  saveGeneralVoucher: (voucher) => ipcRenderer.invoke('save-general-voucher', voucher),
  updateGeneralVoucher: (voucher) => ipcRenderer.invoke('update-general-voucher', voucher),
  printGeneralVoucherIPC: (id) => ipcRenderer.invoke('print-general-voucher', id),
  deleteGeneralVoucher: (id) => ipcRenderer.invoke('delete-general-voucher', id),
  searchVouchersByNotes: (queryText, yearId) => ipcRenderer.invoke('search-vouchers-by-notes', queryText, yearId),
  calculateClosingFigures: (yearId) => ipcRenderer.invoke('calculate-closing-figures', yearId),
  saveClosingReport: (data) => ipcRenderer.invoke('save-closing-report', data),
  getClosingReport: (yearId) => ipcRenderer.invoke('get-closing-report', yearId),
  getAccountingPeriods: (yearId) => ipcRenderer.invoke('get-accounting-periods', yearId),
  closeAccountingPeriod: (yearId, month, note) => ipcRenderer.invoke('close-accounting-period', yearId, month, note),
  reopenAccountingPeriod: (yearId, month, reason) => ipcRenderer.invoke('reopen-accounting-period', yearId, month, reason),
  getAccountingPeriodAudit: (periodId) => ipcRenderer.invoke('get-accounting-period-audit', periodId),
  runFinancialIntegrityCheck: (yearId, checkDate) => ipcRenderer.invoke('run-financial-integrity-check', yearId, checkDate),
  getFinancialIntegrityHistory: (yearId) => ipcRenderer.invoke('get-financial-integrity-history', yearId),
  
  getAuditLogs: (yearId) => ipcRenderer.invoke('get-audit-logs', yearId),
  getTrashItems: (yearId) => ipcRenderer.invoke('get-trash-items', yearId),
  restoreTrashItem: (id) => ipcRenderer.invoke('restore-trash-item', id),
  permanentlyDeleteTrashItem: (id) => ipcRenderer.invoke('permanently-delete-trash-item', id),
  selectBackupDirectory: () => ipcRenderer.invoke('select-backup-directory'),
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  checkAppUpdates: () => ipcRenderer.invoke('check-app-updates'),
  downloadAndInstallUpdate: (payload) => ipcRenderer.invoke('download-and-install-update', payload),
  onAppUpdateProgress: (callback) => {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on('app-update-progress', listener);
    return () => ipcRenderer.removeListener('app-update-progress', listener);
  },
  openSectionWindow: (options) => ipcRenderer.invoke('open-section-window', options),
  closeAllSectionWindows: () => ipcRenderer.invoke('close-all-section-windows'),
  cascadeSectionWindows: () => ipcRenderer.invoke('cascade-section-windows'),
  getSessionContext: () => ipcRenderer.invoke('get-session-context'),
  setSessionContext: (context) => ipcRenderer.invoke('set-session-context', context),
  logoutUser: () => ipcRenderer.invoke('logout-user'),
  getOpenSectionWindows: () => ipcRenderer.invoke('get-open-section-windows'),
  notifyDataChanged: (info) => ipcRenderer.invoke('notify-data-changed', info),
  onSectionWindowReopen: (callback) => {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on('section-window-reopen', listener);
    return () => ipcRenderer.removeListener('section-window-reopen', listener);
  },
  onOpenSectionsChanged: (callback) => {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on('open-sections-changed', listener);
    return () => ipcRenderer.removeListener('open-sections-changed', listener);
  },
  onAppDataUpdated: (callback) => {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on('app-data-updated', listener);
    return () => ipcRenderer.removeListener('app-data-updated', listener);
  },
  getMobileSyncInfo: () => ipcRenderer.invoke('get-mobile-sync-info')
});
