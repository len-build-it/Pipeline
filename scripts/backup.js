import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../server/config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const pgBinDir = process.env.PG_BIN_DIR || 'C:\\Program Files\\PostgreSQL\\18\\bin';
const pgDumpBin = path.join(pgBinDir, process.platform === 'win32' ? 'pg_dump.exe' : 'pg_dump');

const databaseUrl = process.env.DATABASE_URL || config.databaseUrl;
if (!databaseUrl) {
  console.error('DATABASE_URL is required to create a backup.');
  process.exit(1);
}

const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
const timestamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;

const backupsDir = path.join(rootDir, '.db', 'backups');
mkdirSync(backupsDir, { recursive: true });
const outputFile = path.join(backupsDir, `pipeline-${timestamp}.dump`);

const result = spawnSync(
  pgDumpBin,
  [
    '--format=custom',
    '--no-owner',
    '--no-privileges',
    `--dbname=${databaseUrl}`,
    `--file=${outputFile}`,
  ],
  {
    cwd: rootDir,
    stdio: ['ignore', 'inherit', 'inherit'],
  }
);

if (result.error) {
  console.error(`Failed to run pg_dump: ${result.error.message}`);
  process.exit(1);
}

if (result.status !== 0) {
  console.error(`pg_dump exited with code ${result.status}.`);
  process.exit(result.status || 1);
}

console.log(`Backup written to ${outputFile}`);
