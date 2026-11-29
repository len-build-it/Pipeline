import { Writable } from 'node:stream';
import readline from 'node:readline/promises';
import { createPool, withTransaction } from '../db/client.js';
import { generateRandomToken, hashPassword } from '../server/auth/crypto.js';
import { config } from '../server/config.js';

async function main() {
  const databaseUrl = process.env.DATABASE_URL || config.databaseUrl;
  const pool = createPool(databaseUrl);
  const isTTY = Boolean(process.stdin.isTTY);

  let muted = false;
  const mutableStdout = new Writable({
    write(chunk, encoding, callback) {
      if (!muted) {
        process.stdout.write(chunk, encoding);
      }
      callback();
    },
  });

  let rl = null;
  let lineIterator = null;

  async function ask(promptText, { secret = false } = {}) {
    if (!isTTY) {
      process.stdout.write(promptText);
      const next = await lineIterator.next();
      process.stdout.write('\n');
      if (next.done) {
        throw new Error('Unexpected end of input.');
      }
      return next.value;
    }

    if (!secret) {
      return rl.question(promptText);
    }

    process.stdout.write(promptText);
    muted = true;
    try {
      const value = await rl.question('');
      process.stdout.write('\n');
      return value;
    } finally {
      muted = false;
    }
  }

  try {
    const preCheck = await pool.query('SELECT COUNT(*)::int AS count FROM users');
    if (preCheck.rows[0].count !== 0) {
      console.error('Refusing to bootstrap owner: users table is not empty.');
      process.exitCode = 1;
      return;
    }

    rl = readline.createInterface({
      input: process.stdin,
      output: isTTY ? mutableStdout : undefined,
      terminal: isTTY,
    });
    if (!isTTY) {
      lineIterator = rl[Symbol.asyncIterator]();
    }

    const rawEmail = (await ask('Owner email: ')).trim().toLowerCase();
    if (!rawEmail || !rawEmail.includes('@')) {
      console.error('A valid owner email address is required.');
      process.exitCode = 1;
      return;
    }

    const displayName = (await ask('Owner display name: ')).trim();
    if (!displayName) {
      console.error('Owner display name is required.');
      process.exitCode = 1;
      return;
    }

    const password = await ask('Owner password (12 to 128 characters): ', { secret: true });
    if (password.length < 12 || password.length > 128) {
      console.error('Password must be between 12 and 128 characters.');
      process.exitCode = 1;
      return;
    }

    const confirmPassword = await ask('Confirm owner password: ', { secret: true });
    if (password !== confirmPassword) {
      console.error('Passwords do not match.');
      process.exitCode = 1;
      return;
    }

    const orgInput = await ask('Organization names (comma-separated): ');
    const orgNames = orgInput
      .split(',')
      .map((name) => name.trim())
      .filter((name) => name.length > 0);

    if (orgNames.length === 0) {
      console.error('At least one organization name is required.');
      process.exitCode = 1;
      return;
    }

    const passwordHash = await hashPassword(password);
    const ownerId = 'usr-' + generateRandomToken(8);

    const createdOrgs = await withTransaction(async (client) => {
      const check = await client.query('SELECT COUNT(*)::int AS count FROM users');
      if (check.rows[0].count !== 0) {
        throw new Error('Refusing to bootstrap owner: users table is not empty.');
      }

      await client.query(
        `INSERT INTO users (id, email, password_hash, display_name, status, is_owner)
         VALUES ($1, $2, $3, $4, 'active', TRUE)`,
        [ownerId, rawEmail, passwordHash, displayName]
      );

      const orgs = [];
      for (const name of orgNames) {
        const orgId = 'org-' + generateRandomToken(8);
        await client.query(
          `INSERT INTO organizations (id, name, status)
           VALUES ($1, $2, 'active')`,
          [orgId, name]
        );
        orgs.push({ id: orgId, name });
      }
      return orgs;
    }, pool);

    console.log(`Created owner: ${ownerId}`);
    for (const org of createdOrgs) {
      console.log(`Created organization: ${org.id} (${org.name})`);
    }
    console.log(`Sign in at: ${config.publicAppUrl}`);
  } catch (err) {
    console.error(`Owner bootstrap failed: ${err.message}`);
    process.exitCode = 1;
  } finally {
    if (rl) rl.close();
    await pool.end();
  }
}

main();
