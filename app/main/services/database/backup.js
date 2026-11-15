const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { dbRun } = require('./index');
const { dbPath } = require('./connection');

async function saveDatabaseSnapshot(destination) {
  const target = path.resolve(destination);
  const live = path.resolve(dbPath);
  if (target.toLowerCase() === live.toLowerCase()) throw new Error('BACKUP_TARGET_IS_LIVE_DATABASE');
  const temporary = path.join(path.dirname(target), `.backup-${randomUUID()}.sqlite`);
  try {
    await dbRun('VACUUM INTO ?', [temporary]);
    await fs.rename(temporary, target);
  } finally {
    await fs.rm(temporary, { force: true });
  }
}

module.exports = { saveDatabaseSnapshot };
