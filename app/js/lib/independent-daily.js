(function (scope) {
  'use strict';
  const defaults = [
    ['system1', 1, 'idr_system1'], ['system2', 1, 'idr_system2'],
    ['line', 1, 'idr_line'], ['grab', 1, 'idr_grab'],
    ['yellow', 2, 'idr_yellow'], ['green', 2, 'idr_green'], ['expenses', 2, 'idr_expenses']
  ];
  function fail(code) { throw Object.assign(new Error(code), { code }); }
  function date(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1900-01-01' || value > '9999-12-31' || !Number.isFinite(Date.parse(value + 'T12:00:00Z')) || new Date(value + 'T12:00:00Z').toISOString().slice(0, 10) !== value) fail('idr_invalid_date');
    return value;
  }
  function minor(value, nullable = false) {
    if (value === '' || value === null || value === undefined) return nullable ? null : 0;
    if (!['string', 'number'].includes(typeof value) || !/^\d+(?:\.\d{1,2})?$/.test(String(value)) || !Number.isFinite(Number(value)) || Number(value) > 1000000000) fail('idr_invalid_amount');
    return Math.round(Number(value) * 100);
  }
  function items(value) {
    if (!Array.isArray(value) || value.length > 100) fail('idr_invalid_items');
    const ids = new Set();
    return value.map(row => {
      if (!row || typeof row.id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(row.id) || ids.has(row.id) || ![1,2].includes(row.group)) fail('idr_invalid_items');
      ids.add(row.id);
      const names = { ar: String(row.names?.ar || '').trim(), en: String(row.names?.en || '').trim() };
      if (!names.ar || !names.en || names.ar.length > 120 || names.en.length > 120) fail('idr_invalid_items');
      return { id: row.id, group: row.group, names, enabled: row.enabled !== false };
    });
  }
  function calculate(rows, actual) {
    const first = rows.filter(r => r.group === 1).reduce((n,r) => n + minor(r.amount), 0);
    const second = rows.filter(r => r.group === 2).reduce((n,r) => n + minor(r.amount), 0);
    // LINE and Grab contribute to the displayed total only. Cash is funded
    // exclusively by the two systems, regardless of item labels or ordering.
    const cashSystems = rows.filter(r => r.group === 1 && ['system1','system2'].includes(r.id))
      .reduce((n,r) => n + minor(r.amount), 0);
    const expected = cashSystems - second;
    const cash = minor(actual, true);
    return { first: first / 100, second: second / 100, expected: expected / 100, actual: cash === null ? null : cash / 100, difference: cash === null ? null : (cash - expected) / 100 };
  }
  function statement(vouchers) {
    const totals = { first:0, second:0, expected:0, actual:0, difference:0, reconciledExpected:0, pending:0, count:vouchers.length };
    for (const v of vouchers) {
      const c = calculate(v.items, v.actual);
      for (const key of ['first','second','expected']) totals[key] += Math.round(c[key]*100);
      if (c.actual === null) totals.pending++;
      else { totals.actual += Math.round(c.actual*100); totals.difference += Math.round(c.difference*100); totals.reconciledExpected += Math.round(c.expected*100); }
    }
    for (const key of ['first','second','expected','actual','difference','reconciledExpected']) totals[key] /= 100;
    if (totals.pending === totals.count) { totals.actual = null; totals.difference = null; }
    return totals;
  }
  const api = { defaults, date, minor, items, calculate, statement, fail };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else scope.IndependentDaily = api;
})(typeof window !== 'undefined' ? window : globalThis);
