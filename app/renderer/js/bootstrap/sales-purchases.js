import { initEvents as initSalesEvents } from '../pages/sales/events.js';
import { attachEvents as initPurchasesEvents } from '../pages/purchases/events.js';

let initialized = false;

function initializeSalesAndPurchases() {
  if (initialized || !window.currentUser) return;
  initialized = true;
  const user = window.currentUser;
  if (user.role === 'manager' || user.permissions?.sales) void initSalesEvents();
  if (user.role === 'manager' || user.permissions?.reports) initPurchasesEvents();
}

window.addEventListener('stateChanged', initializeSalesAndPurchases);

if (window.currentUser) initializeSalesAndPurchases();
