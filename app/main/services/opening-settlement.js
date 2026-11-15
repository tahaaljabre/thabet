function isHadramoutCompany(settings) {
  const name = String(settings.companyName || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const taxNumber = String(settings.taxNumber || '').replace(/\D/g, '');
  return name === 'HADRAMOUTALYEMENRESTAURANT' || taxNumber === '0835565012794';
}

function isOpeningSettlement(settings, yearId, date) {
  return settings.openingSettlementDates?.[yearId] === date;
}

module.exports = { isHadramoutCompany, isOpeningSettlement };
