import { existsSync, readFileSync } from 'node:fs';
import { createHmac, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import mysql from 'mysql2/promise';
import { hashPassword } from '@better-auth/utils/password';

function readEnvFile(path) {
  if (!existsSync(path)) return {};
  return readFileSync(path, 'utf8').split(/\r?\n/).reduce((values, line) => {
    const match = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match) return values;
    return { ...values, [match[1]]: match[2].replace(/^['"]|['"]$/g, '') };
  }, {});
}

function environmentValue(name, fileEnvironment, fallback = '') {
  return process.env[name] ?? fileEnvironment[name] ?? fallback;
}

function loadConfig() {
  const fileEnvironment = readEnvFile(resolve('.env.local'));
  const config = {
    host: environmentValue('DATABASE_HOST', fileEnvironment, '127.0.0.1'),
    port: Number(environmentValue('DATABASE_PORT', fileEnvironment, '3306')),
    database: environmentValue('DATABASE_NAME', fileEnvironment, 'thewine'),
    user: environmentValue('DATABASE_USER', fileEnvironment, 'root'),
    password: environmentValue('DATABASE_PASSWORD', fileEnvironment),
    cpfSecret: environmentValue('CUSTOMER_CPF_LOOKUP_SECRET', fileEnvironment),
    demoPassword: environmentValue('SEED_CUSTOMER_PASSWORD', fileEnvironment),
  };
  const host = config.host.toLowerCase();
  if (!['127.0.0.1', 'localhost'].includes(host)) throw new Error('Seed bloqueado: DATABASE_HOST precisa apontar para o MySQL local.');
  if (config.database !== 'thewine') throw new Error('Seed bloqueado: DATABASE_NAME precisa ser exatamente thewine.');
  if (config.cpfSecret.length < 32) throw new Error('Seed bloqueado: CUSTOMER_CPF_LOOKUP_SECRET precisa ter pelo menos 32 caracteres.');
  if (config.demoPassword.length < 8) throw new Error('Seed bloqueado: SEED_CUSTOMER_PASSWORD precisa ter pelo menos 8 caracteres.');
  return config;
}

function hashCpf(cpf, secret) {
  return createHmac('sha256', secret).update(cpf).digest('hex');
}

function dateFor(index) {
  const month = String(((index - 1) % 12) + 1).padStart(2, '0');
  const day = String(((index - 1) % 27) + 1).padStart(2, '0');
  return `1990-${month}-${day}`;
}

function customerData(index) {
  const serial = String(index).padStart(3, '0');
  const cpf = String(90000000000 + index);
  const phoneDigits = String(988900000 + index).padStart(9, '0');
  return {
    name: `Cliente Simulado ${serial}`,
    email: `cliente.simulado.${serial}@demo.thewine.local`,
    cpf,
    phone: `(91) ${phoneDigits.slice(0, 5)}-${phoneDigits.slice(5)}`,
    normalizedPhone: `5591${phoneDigits}`,
    birthDate: dateFor(index),
    marketingConsent: index % 2 === 0 ? 1 : 0,
  };
}

async function ensureUser(connection, data, cpfSecret) {
  const [rows] = await connection.execute('SELECT id FROM `user` WHERE email = ? LIMIT 1', [data.email]);
  const now = new Date();
  if (rows[0]) {
    return { id: rows[0].id, created: false };
  }
  const id = randomUUID();
  await connection.execute(
    `INSERT INTO \`user\`
       (id, name, email, emailVerified, createdAt, updatedAt, cpf_lookup_hash, birth_date, terms_accepted_at, terms_version, marketing_consent)
     VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?, 'placeholder-v1', ?)`,
    [id, data.name, data.email, now, now, hashCpf(data.cpf, cpfSecret), data.birthDate, now, data.marketingConsent],
  );
  return { id, created: true };
}

async function ensureAccount(connection, userId, password, now) {
  const [rows] = await connection.execute(
    'SELECT id FROM account WHERE userId = ? AND providerId = \'credential\' LIMIT 1',
    [userId],
  );
  if (rows[0]) return false;
  await connection.execute(
    `INSERT INTO account (id, accountId, providerId, userId, password, createdAt, updatedAt)
     VALUES (?, ?, 'credential', ?, ?, ?, ?)`,
    [randomUUID(), userId, userId, await hashPassword(password), now, now],
  );
  return true;
}

async function ensureCustomer(connection, userId, data) {
  const [rows] = await connection.execute('SELECT id FROM customers WHERE auth_user_id = ? LIMIT 1', [userId]);
  if (rows[0]) {
    await connection.execute(
      `UPDATE customers
       SET name = ?, phone = ?, normalized_phone = ?, email = ?, birth_date = ?, marketing_consent = ?
       WHERE id = ?`,
      [data.name, data.phone, data.normalizedPhone, data.email, data.birthDate, data.marketingConsent, rows[0].id],
    );
    return false;
  }
  await connection.execute(
    `INSERT INTO customers
       (name, phone, normalized_phone, email, birth_date, marketing_consent, notes, auth_user_id)
     VALUES (?, ?, ?, ?, ?, ?, 'Conta simulada para homologação local', ?)`,
    [data.name, data.phone, data.normalizedPhone, data.email, data.birthDate, data.marketingConsent, userId],
  );
  return true;
}

async function main() {
  const config = loadConfig();
  const connection = await mysql.createConnection({ host: config.host, port: config.port, database: config.database, user: config.user, password: config.password });
  let usersCreated = 0;
  let accountsCreated = 0;
  let customersCreated = 0;
  try {
    await connection.beginTransaction();
    for (let index = 1; index <= 100; index += 1) {
      const data = customerData(index);
      const user = await ensureUser(connection, data, config.cpfSecret);
      if (user.created) usersCreated += 1;
      const now = new Date();
      if (await ensureAccount(connection, user.id, config.demoPassword, now)) accountsCreated += 1;
      if (await ensureCustomer(connection, user.id, data)) customersCreated += 1;
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    await connection.end();
  }
  console.log(`Contas simuladas prontas: 100 clientes vinculados (${usersCreated} usuários, ${accountsCreated} credenciais e ${customersCreated} clientes novos).`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'Falha ao criar contas simuladas.');
  process.exitCode = 1;
});
