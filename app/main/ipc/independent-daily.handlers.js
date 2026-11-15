const { ipcMain } = require('electron');
const { requireAuth } = require('./auth.helper');
const service = require('../services/independent-daily.service');
function registerIndependentDailyHandlers() {
  for (const [channel, method] of Object.entries({
    'idr-settings':'getSettings', 'idr-save-settings':'saveSettings',
    'idr-delete-voucher':'deleteVoucher', 'idr-voucher':'getVoucher', 'idr-save-voucher':'saveVoucher', 'idr-statement':'getStatement'
  })) {
    ipcMain.handle(channel, requireAuth({ permission:'reports' }, async (_event,...args) => {
      try { return { success:true, data:await service[method](...args) }; }
      catch (error) { return { success:false, code:String(error.code || '').startsWith('idr_') ? error.code : 'idr_error' }; }
    }));
  }
}
module.exports = { registerIndependentDailyHandlers };
