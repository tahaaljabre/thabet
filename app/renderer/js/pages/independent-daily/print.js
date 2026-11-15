import { text, voucherReport, statementReport, companyHeader } from './ui.js';
let preview = null;
export function refreshPreview() {
  if (!preview) return;
  const {voucher,statement} = preview;
  const html = statement ? companyHeader() + '<h1>' + text('idr_statement') + '</h1><p>' + text('idr_statement_hint') + '</p>' + statementReport(statement,true) : voucherReport(voucher);
  document.getElementById('dr-preview-content').innerHTML = html;
}
export function previewReport(voucher, statement) {
  preview = JSON.parse(JSON.stringify({voucher,statement}));
  refreshPreview();
  const dialog = document.getElementById('dr-preview');
  if (!dialog.open) dialog.showModal();
}
export async function printPreview() {
  if (!preview) return;
  const area = document.getElementById('daily-print');
  area.innerHTML = document.getElementById('dr-preview-content').innerHTML;
  // Wait for the restaurant logo so preview and printed output agree.
  await Promise.all([...area.querySelectorAll('img')].map(img => img.decode().catch(() => {})));
  window.print();
}
