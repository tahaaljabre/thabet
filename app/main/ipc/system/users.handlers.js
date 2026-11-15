const { ipcMain } = require('electron');
const systemService = require('../../services/system.service');
const { resolveWindowSession, setWindowSession, clearWindowSession, clearAllWindowSessions, activeWindowSessionCount } = require('../../services/system/users/session');
const { requireAuth } = require('../auth.helper');
const { destroyAllPooledWindows } = require('./windows.handlers');
const { withTransaction } = require('../../services/database/transaction');

function registerUserHandlers() {
  // Users
    ipcMain.handle('check-users-count', async () => {
      return await systemService.checkUsersCount();
    });
    ipcMain.handle('get-login-usernames', () => systemService.getLoginUsernames());
  
    ipcMain.handle('create-user', (event, username, password, role, permissions) => withTransaction(async () => {
      const { count } = await systemService.checkUsersCount();

      // Bootstrap is the only unauthenticated user creation path. Once an
      // account exists, adding users remains restricted to a signed-in manager.
      if (count === 0) {
        return await systemService.createUser(username, password, 'manager', permissions);
      }

      if (resolveWindowSession(event.sender.id).role !== 'manager') {
        return { success: false, error: 'غير مصرح - هذه العملية تتطلب صلاحيات مدير' };
      }

      return await systemService.createUser(username, password, role, permissions);
    }, { immediate: true }));
  
    ipcMain.handle('update-user', requireAuth({ role: 'manager' }, async (event, id, username, password, permissions) => {
      return await systemService.updateUser(id, username, password, permissions);
    }));
  
    ipcMain.handle('login-user', async (event, username, password) => {
      const previous = resolveWindowSession(event.sender.id);
      const result = await systemService.loginUser(username, password);
      if (result && result.success && result.user) {
        const sameUser = previous.user?.id === result.user.id;
        setWindowSession(event.sender.id, {
          role: result.user.role,
          permissions: result.user.permissions,
          user: result.user,
          yearId: sameUser ? previous.yearId : null,
          yearName: sameUser ? previous.yearName : ''
        });
      }
      return result;
    });

    ipcMain.handle('logout-user', async (event) => {
      if (resolveWindowSession(event.sender.id).role) destroyAllPooledWindows();
      clearWindowSession(event.sender.id);
      if (activeWindowSessionCount() === 0) {
        systemService.setActiveSession(null, {});
      }
      return { success: true };
    });
  
    ipcMain.handle('get-users', requireAuth({ role: 'manager' }, async () => {
      return await systemService.getUsers();
    }));
  
    ipcMain.handle('delete-user', requireAuth({ role: 'manager' }, async (event, id) => {
      return await systemService.deleteUser(id);
    }));
  
    ipcMain.handle('clear-all-data', requireAuth({ role: 'manager' }, async () => {
      const result = await systemService.clearAllData();
      clearAllWindowSessions();
      return result;
    }));
}

module.exports = { registerUserHandlers };
