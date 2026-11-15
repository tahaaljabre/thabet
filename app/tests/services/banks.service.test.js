const {
  saveBankAccount,
  initializeMissingCashVaults,
  getBankAccountsWithBalance,
  getCashVaultMovement,
  saveBankTransaction,
  getBankTransactions,
  deleteBankTransaction,
  saveBankSalesMappings,
  getBankSalesMappings
} = require('../../main/services/banks.service');
const { closeDatabase, dbRun, dbGet, waitForDatabaseReady } = require('../../main/services/database');

describe('Banks / Vault Service', () => {
  beforeAll(async () => {
    await waitForDatabaseReady();
  });

  afterAll(async () => {
    await closeDatabase();
  });

  it('initializes a missing cash vault once at startup', async () => {
    await initializeMissingCashVaults();
    await initializeMissingCashVaults();
    const accounts = await getBankAccountsWithBalance(1);
    expect(accounts.filter(a => a.is_cash_vault === 1)).toHaveLength(1);
  });

  it('keeps old unassigned transactions unchanged when reading balances', async () => {
    const expense = await dbRun(
      `INSERT INTO expenses (report_date, name, amount, year_id)
       VALUES ('2026-11-15', 'Unassigned expense', 100, 1)`
    );
    const balances = await getBankAccountsWithBalance(1);
    const refreshed = await getBankAccountsWithBalance(1);
    expect(refreshed).toEqual(balances);
    const row = await dbGet('SELECT account_id FROM expenses WHERE id = ?', [expense.lastID]);
    expect(row.account_id).toBeNull();
  });

  it('posts a bank receipt as a debit to the receiving bank and reverses it on cancellation', async () => {
    const bank = await saveBankAccount({ bank_name: 'Receipt Test Bank', opening_balance: 0, year_id: 1 });
    const receipt = await saveBankTransaction({
      tx_type: 'Receipt', tx_date: '2026-11-15', year_id: 1, amount: 125.30, to_account_id: bank.id, created_by: 'Admin'
    });
    const journal = () => dbGet(
      `SELECT SUM(l.debit_minor - l.credit_minor) AS movement
       FROM JournalLines l JOIN LedgerAccounts a ON a.id = l.account_id
       WHERE a.year_id = 1 AND a.bank_account_id = ?`, [bank.id]
    );
    expect((await journal()).movement).toBe(12530);
    expect((await getBankAccountsWithBalance(1)).find(account => account.id === bank.id).current_balance).toBe(125.30);
    await deleteBankTransaction(receipt.id);
    expect((await journal()).movement).toBe(0);
    expect((await getBankAccountsWithBalance(1)).find(account => account.id === bank.id).current_balance).toBe(0);
  });

  it('counts only cash vault movements in the requested period', async () => {
    const year = await dbRun("INSERT INTO FinancialYears (YearName, IsClosed) VALUES ('Vault Period Test', 0)");
    const yearId = year.lastID;
    await initializeMissingCashVaults();
    const vault = (await getBankAccountsWithBalance(yearId)).find(account => account.is_cash_vault);
    const bank = await saveBankAccount({ bank_name: 'Vault Period Bank', opening_balance: 0, year_id: yearId });
    const base = { year_id: yearId, created_by: 'Admin' };
    await saveBankTransaction({ ...base, tx_date: '2026-11-19', tx_type: 'Receipt', amount: 500, to_account_id: vault.id });
    await saveBankTransaction({ ...base, tx_date: '2026-11-20', tx_type: 'Payment', amount: 200, from_account_id: bank.id });
    await saveBankTransaction({ ...base, tx_date: '2026-11-20', tx_type: 'Transfer', amount: 50, from_account_id: bank.id, to_account_id: vault.id });
    await saveBankTransaction({ ...base, tx_date: '2026-11-21', tx_type: 'Payment', amount: 20, from_account_id: vault.id });
    expect(await getCashVaultMovement('2026-11-20', '2026-11-20', yearId)).toBe(50);
  });

  it('should save a new bank account', async () => {
    const res = await saveBankAccount({
      bank_name: 'Test Bank',
      account_number: '12345',
      opening_balance: 1000,
      start_date: '2023-01-01',
      year_id: 1
    });
    
    expect(res.success).toBe(true);
    expect(res.id).toBeDefined();

    const accounts = await getBankAccountsWithBalance(1);
    const bank = accounts.find(a => a.id === res.id);
    expect(bank).toBeDefined();
    expect(bank.bank_name).toBe('Test Bank');
    expect(bank.current_balance).toBe(1000); // 1000 opening + 0 transactions
  });

  it('should add a transaction and update balance', async () => {
    const accounts = await getBankAccountsWithBalance(1);
    const bank = accounts.find(a => a.bank_name === 'Test Bank');
    
    // Deposit 500
    const txRes = await saveBankTransaction({
      tx_date: '2023-10-02',
      tx_type: 'Deposit',
      to_account_id: bank.id,
      amount: 500,
      description: 'Test Deposit',
      created_by: 'Admin',
      year_id: 1
    });

    expect(txRes.success).toBe(true);

    const updatedAccounts = await getBankAccountsWithBalance(1);
    const updatedBank = updatedAccounts.find(a => a.id === bank.id);
    
    // 1000 opening + 500 deposit
    expect(updatedBank.current_balance).toBe(1500);

    // Verify transaction exists
    const txs = await getBankTransactions(1);
    const myTx = txs.find(t => t.id === txRes.id);
    expect(myTx).toBeDefined();
    expect(myTx.amount).toBe(500);

    const firstPage = await getBankTransactions(1, { limit: 1, offset: 0 });
    const secondPage = await getBankTransactions(1, { limit: 1, offset: 1 });
    expect(firstPage).toHaveLength(1);
    expect(secondPage).toHaveLength(0);

    const bankMovements = await getBankTransactions(1, { accountId: bank.id, limit: 1, offset: 0 });
    const cashVault = accounts.find(a => a.is_cash_vault === 1);
    const cashMovements = await getBankTransactions(1, { accountId: cashVault.id, limit: 1, offset: 0 });
    expect(bankMovements.map(tx => tx.id)).toContain(txRes.id);
    expect(cashMovements.map(tx => tx.id)).not.toContain(txRes.id);
  });

  it('should keep the same sales channel mapped independently in each financial year', async () => {
    const yearTwo = await dbRun(
      "INSERT INTO FinancialYears (YearName, IsClosed) VALUES ('Bank Mapping Year 2', 0)"
    );
    const yearOneAccounts = await getBankAccountsWithBalance(1);
    const yearOneAccount = yearOneAccounts.find(account => account.bank_name === 'Test Bank');
    const yearTwoAccountResult = await saveBankAccount({
      bank_name: 'Year Two Bank',
      account_number: 'YEAR-2',
      opening_balance: 0,
      start_date: '2024-01-01',
      year_id: yearTwo.lastID
    });

    await saveBankSalesMappings([
      { channel_name: 'kbank', bank_account_id: yearOneAccount.id }
    ], 1);
    await saveBankSalesMappings([
      { channel_name: 'kbank', bank_account_id: yearTwoAccountResult.id }
    ], yearTwo.lastID);

    const yearOneMappings = await getBankSalesMappings(1);
    const yearTwoMappings = await getBankSalesMappings(yearTwo.lastID);
    expect(yearOneMappings).toEqual(expect.arrayContaining([
      expect.objectContaining({ channel_name: 'kbank', bank_account_id: yearOneAccount.id, year_id: 1 })
    ]));
    expect(yearTwoMappings).toEqual(expect.arrayContaining([
      expect.objectContaining({
        channel_name: 'kbank',
        bank_account_id: yearTwoAccountResult.id,
        year_id: yearTwo.lastID
      })
    ]));

    await expect(saveBankSalesMappings([
      { channel_name: 'grab', bank_account_id: yearOneAccount.id }
    ], yearTwo.lastID)).rejects.toThrow('سنة مالية مختلفة');
  });

  it('should mark historical transfers and reject transfers to the same account', async () => {
    const accounts = await getBankAccountsWithBalance(1);
    const bank = accounts.find(a => a.bank_name === 'Test Bank');
    const vault = accounts.find(a => a.is_cash_vault === 1);

    const historicalTransfer = await saveBankTransaction({
      tx_date: '2022-12-31',
      tx_type: 'Transfer',
      from_account_id: vault.id,
      to_account_id: bank.id,
      amount: 100,
      created_by: 'Admin',
      year_id: 1
    });
    expect(historicalTransfer.success).toBe(true);
    expect(historicalTransfer.warning).toContain('ضمن الرصيد الافتتاحي');

    await expect(saveBankTransaction({
      tx_date: '2023-10-02',
      tx_type: 'Transfer',
      from_account_id: bank.id,
      to_account_id: bank.id,
      amount: 100,
      year_id: 1
    })).rejects.toThrow('الحساب نفسه');
  });

  it('excludes cancelled sales while preserving legacy channel rows under an old cashier name', async () => {
    const year = await dbRun("INSERT INTO FinancialYears (YearName, IsClosed) VALUES ('Bank Voided Sales', 0)");
    const yearId = year.lastID;
    const bank = await saveBankAccount({
      bank_name: 'Voided Sales Test Bank',
      opening_balance: 1000,
      start_date: '2026-11-01',
      year_id: yearId
    });
    await saveBankSalesMappings([
      { channel_name: 'kbank', bank_account_id: bank.id },
      { channel_name: 'custom_test', bank_account_id: bank.id }
    ], yearId);
    await dbRun(
      `INSERT INTO daily_reports (report_date, cashier_name, year_id, kbank, is_voided)
       VALUES ('2026-11-12', 'Test cashier', ?, 100, 0), ('2026-11-13', 'Test cashier', ?, 500, 1)`,
      [yearId, yearId]
    );
    await dbRun(
      `INSERT INTO DailyReportChannelSales (report_date, cashier_name, year_id, channel_key, amount)
       VALUES ('2026-11-12', 'Test cashier', ?, 'custom_test', 50),
              ('2026-11-13', 'Test cashier', ?, 'custom_test', 250),
              ('2026-11-12', 'Old cashier name', ?, 'custom_test', 700)`,
      [yearId, yearId, yearId]
    );

    const accounts = await getBankAccountsWithBalance(yearId);
    expect(accounts.find(account => account.id === bank.id).current_balance).toBe(1850);

    const destination = await saveBankAccount({ bank_name: 'Other Test Bank', opening_balance: 0, year_id: yearId });
    await expect(saveBankSalesMappings([
      { channel_name: 'kbank', bank_account_id: destination.id },
      { channel_name: 'custom_test', bank_account_id: bank.id }
    ], yearId)).rejects.toThrow('FIN_BANK_MAPPING_HAS_SALES');
    const after = await getBankAccountsWithBalance(yearId);
    expect(after.find(account => account.id === bank.id).current_balance).toBe(1850);
    expect(after.find(account => account.id === destination.id).current_balance).toBe(0);
  });
});
