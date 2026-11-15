const { registerIndependentDailyHandlers } = require('./independent-daily.handlers');
const { registerExpensesHandlers } = require('./expenses.handlers');
const { registerReportsHandlers } = require('./reports.handlers');
const { registerEmployeesHandlers } = require('./employees.handlers');
const { registerSuppliersHandlers } = require('./suppliers.handlers');
const { registerBanksHandlers } = require('./banks.handlers');
const { registerDashboardHandlers } = require('./dashboard.handlers');
const { registerVaultHandlers } = require('./vault.handlers');
const { registerArchiveHandlers } = require('./archive.handlers');
const { registerSystemHandlers } = require('./system.handlers');
const { registerExcelHandlers } = require('./excel.handlers');

function registerAllHandlers(mainWindow, isAppFrame) {
  const { ipcMain } = require('electron');
  const originalHandle = ipcMain.handle;
  ipcMain.handle = function (channel, handler) {
    return originalHandle.call(this, channel, (event, ...args) => {
      if (!isAppFrame(event)) return { success: false, error: 'IPC_SENDER_NOT_ALLOWED' };
      return handler(event, ...args);
    });
  };
  try {
  registerIndependentDailyHandlers();
  registerExpensesHandlers();
  registerReportsHandlers();
  registerEmployeesHandlers();
  registerSuppliersHandlers();
  registerBanksHandlers();
  registerDashboardHandlers();
  registerVaultHandlers();
  registerArchiveHandlers();
  registerSystemHandlers(mainWindow);
  registerExcelHandlers();
  } finally {
    ipcMain.handle = originalHandle;
  }
}

module.exports = {
  registerAllHandlers
};
