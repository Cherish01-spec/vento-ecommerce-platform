import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { test } from 'node:test';
import { randomBytes } from 'node:crypto';

const settings = {
  ...process.env,
  NODE_ENV: 'test',
  JWT_SECRET: randomBytes(32).toString('hex'),
  OTP_PEPPER: randomBytes(32).toString('hex'),
  PORT: '0',
  CLIENT_URL: 'http://localhost:5173',
  MONGODB_URI: process.env.TEST_MONGODB_URI ?? '',
  DEMO_MODE: 'true',
  STRIPE_SECRET_KEY: '',
  STRIPE_WEBHOOK_SECRET: '',
};

async function boot(t, overrides) {
  const child = spawn(process.execPath, ['src/index.js'], {
    env: { ...settings, ...overrides },
    stdio: ['ignore', 'pipe', 'inherit'],
    windowsHide: true,
  });
  t.after(() => child.kill());
  let dbStatus;
  for await (const line of createInterface({ input: child.stdout })) {
    if (line.startsWith('MongoDB')) dbStatus = line;
    const match = line.match(/listening on port (\d+)/);
    if (match) {
      assert.match(dbStatus, settings.MONGODB_URI ? /connected/ : /skipped/);
      return 'http://127.0.0.1:' + match[1];
    }
  }
  assert.fail('API exited before listening');
}

test('blank keys select the simulator and HTTP errors use the API envelope', async t => {
  const base = await boot(t, {});
  const health = await fetch(base + '/api/health');
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), {
    ok: true, data: { status: 'ok', demoMode: true, paymentMode: 'DEMO_SIM' },
  });

  const missing = await fetch(base + '/api/unknown');
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).error.code, 'NOT_FOUND');

  const demo = await fetch(base + '/api/demo/credentials');
  assert.equal(demo.headers.get('cache-control'), 'no-store');
  assert.equal((await demo.json()).data.credentials.length, 3);
  assert.equal((await fetch(base + '/api/auth/me')).status, 401);
  const invalid = await fetch(base + '/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
  });
  assert.equal(invalid.status, 400);

  const malformed = await fetch(base + '/api/health', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{',
  });
  assert.equal(malformed.status, 400);
  assert.deepEqual(await malformed.json(), {
    ok: false, error: { code: 'INVALID_JSON', message: 'Malformed JSON body.' },
  });
});

test('blank keys do not enable demo access when demo mode is off', async t => {
  const base = await boot(t, { DEMO_MODE: 'false' });
  const response = await fetch(base + '/api/health');
  assert.deepEqual(await response.json(), {
    ok: true, data: { status: 'ok', demoMode: false, paymentMode: 'DEMO_SIM' },
  });
  assert.equal((await fetch(base + '/api/demo/credentials')).status, 404);
});

test('sandbox credentials select Stripe independently of demo mode', async t => {
  const base = await boot(t, {
    DEMO_MODE: 'false',
    STRIPE_SECRET_KEY: 'sk_test_placeholder',
    STRIPE_WEBHOOK_SECRET: 'whsec_placeholder',
  });
  const response = await fetch(base + '/api/health');
  assert.deepEqual(await response.json(), {
    ok: true, data: { status: 'ok', demoMode: false, paymentMode: 'STRIPE' },
  });
});

test('missing, placeholder or shared auth secrets prevent startup', () => {
  for (const overrides of [
    { OTP_PEPPER: '' },
    { JWT_SECRET: 'replace-with-strong-random-string' },
    { OTP_PEPPER: settings.JWT_SECRET },
  ]) {
    const result = spawnSync(process.execPath, ['src/config/env.js'], {
      env: { ...settings, ...overrides }, encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Invalid environment settings/);
    assert.ok(!result.stderr.includes(settings.JWT_SECRET));
  }
});

test('invalid or incomplete Stripe settings fail without logging credentials', () => {
  for (const key of ['unsupported_placeholder', 'sk_test_unpaired']) {
    const result = spawnSync(process.execPath, ['src/config/env.js'], {
      env: { ...settings, STRIPE_SECRET_KEY: key }, encoding: 'utf8',
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Invalid environment settings/);
    assert.ok(!result.stderr.includes(key));
  }
});

test('seed preview is gated by demo mode and omits passwords', () => {
  for (const enabled of [true, false]) {
    const result = spawnSync(process.execPath, ['src/seed/seedData.js', '--preview'], {
      env: { ...settings, DEMO_MODE: String(enabled) }, encoding: 'utf8',
    });
    assert.equal(result.status, 0);
    assert.ok(result.stdout.includes((enabled ? 3 : 0) + ' demo accounts'));
    assert.doesNotMatch(result.stdout, /@/);
  }
});

test('demo fixtures match the documented roles, emails and passwords', async () => {
  const file = new URL('../../agents/credentials.md', import.meta.url);
  const table = readFileSync(file, 'utf8').replaceAll('`', '');
  Object.assign(process.env, settings);
  const { demoUsers } = await import('../src/seed/seedUsers.js');
  assert.equal(new Set(demoUsers.map(user => user.role)).size, 3);
  for (const { role, email, password } of demoUsers) {
    assert.ok(table.includes([role, email, password].join(' | ')), role);
  }
});
