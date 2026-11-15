async function result(promise) {
  const response = await promise;
  if (!response?.success) throw new Error(response?.code || 'idr_denied');
  return response.data;
}
export const api = {
  company: () => window.api.getAppSettings(),
  remove: payload => result(window.api.deleteIndependentDailyVoucher(payload)),
  settings: () => result(window.api.independentDailySettings()),
  saveSettings: payload => result(window.api.saveIndependentDailySettings(payload)),
  voucher: date => result(window.api.independentDailyVoucher(date)),
  save: payload => result(window.api.saveIndependentDailyVoucher(payload)),
  statement: (start,end) => result(window.api.independentDailyStatement(start,end))
};