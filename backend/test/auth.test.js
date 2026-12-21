import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes, randomUUID } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import cookieParser from 'cookie-parser';
import express from 'express';
import mongoose from 'mongoose';
import nodemailer from 'nodemailer';

const uri = process.env.TEST_MONGODB_URI;
const demo = process.env.TEST_DEMO_MODE !== 'false';
const dbName = 'vento_auth_' + randomUUID().replaceAll('-', '');
const account = { email: 'shopper@example.com', password: 'example-password' };
const path = '/api/auth/';
let base, server, User, OtpSession, seedUsers, fixtures;

async function request(route, body, cookie) {
  const response = await fetch(base + route, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(cookie && { cookie }) },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  assert.equal(result.ok, response.ok);
  return { ...result, status: response.status, cookie: response.headers.get('set-cookie') };
}

const login = ({ email, password }) => request(path + 'login', { email, password });
const verify = ({ pendingToken, demoOtp }, otp = demoOtp) =>
  request(path + 'verify-otp', { pendingToken, otp });
const resend = ({ pendingToken }) => request(path + 'resend-otp', { pendingToken });
const cookieValue = result => result.cookie.split(';')[0];

describe('Auth with demo mode ' + demo, { skip: !uri && 'Set TEST_MONGODB_URI' }, () => {
  before(async () => {
    Object.assign(process.env, {
      NODE_ENV: 'test', DEMO_MODE: String(demo), MONGODB_URI: uri,
      JWT_SECRET: randomBytes(32).toString('hex'), OTP_PEPPER: randomBytes(32).toString('hex'),
      STRIPE_SECRET_KEY: '', STRIPE_WEBHOOK_SECRET: '',
      SMTP_HOST: 'smtp.invalid', SMTP_PORT: '587', SMTP_USER: '', SMTP_PASS: '',
      SMTP_FROM: 'sender@example.com',
    });
    const { app } = await import('../src/app.js');
    const { auth } = await import('../src/middleware/auth.js');
    const { requireRole } = await import('../src/middleware/requireRole.js');
    const { errorHandler } = await import('../src/middleware/errorHandler.js');
    ({ User } = await import('../src/models/User.js'));
    ({ OtpSession } = await import('../src/models/OtpSession.js'));
    ({ seedUsers, demoUsers: fixtures } = await import('../src/seed/seedUsers.js'));

    await mongoose.connect(uri, { dbName });
    await Promise.all([User.init(), OtpSession.init()]);
    const harness = express();
    harness.use(cookieParser());
    for (const role of ['STAFF', 'ADMIN']) {
      harness.get('/guard/' + role, auth, requireRole(role), (req, res) => res.json({ ok: true }));
    }
    harness.use(app);
    harness.use(errorHandler);
    server = harness.listen(0, '127.0.0.1');
    await once(server, 'listening');
    base = 'http://127.0.0.1:' + server.address().port;
  });

  after(async () => {
    server?.close();
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  test('strict input validation and cookie requirement', async () => {
    for (const [route, body] of [
      ['register', { ...account, name: 'Buyer', role: 'ADMIN' }],
      ['register', { ...account, name: 'Buyer', password: 'é'.repeat(37) }],
      ['login', { ...account, email: 'bad' }],
      ['verify-otp', { pendingToken: 'x'.repeat(43), otp: 123456 }],
      ['resend-otp', {}],
    ]) assert.equal((await request(path + route, body)).status, 400);
    assert.equal((await request(path + 'me')).status, 401);
    assert.equal((await request(path + 'logout', {})).status, 401);
    assert.equal((await request('/guard/ADMIN', undefined, 'vento_session=invalid')).status, 401);
  });

  test('registration normalizes email, hashes passwords and only creates customers', async () => {
    const data = { ...account, name: 'Buyer', email: account.email.toUpperCase() };
    const result = await request(path + 'register', data);
    assert.equal(result.status, 201);
    assert.equal(result.data.user.role, 'CUSTOMER');
    assert.equal(result.data.user.email, account.email);
    assert.equal(result.cookie, null);
    assert.ok(!('passwordHash' in result.data.user));
    const stored = await User.collection.findOne({ email: account.email });
    assert.match(stored.passwordHash, /^\$2[ab]\$/);
    assert.equal((await request(path + 'register', data)).status, 409);
    assert.equal((await login({ ...account, password: 'wrong-password' })).status, 401);
  });

  if (!demo) {
    test('disabled demo prevents seeding, demo access and OTP echo', async t => {
      assert.equal(await seedUsers(), 0);
      assert.equal((await request('/api/demo/credentials')).status, 404);
      assert.equal((await request('/api/checkout/demo-confirm', {})).status, 404);
      const messages = [];
      t.mock.method(nodemailer, 'createTransport', () => ({
        sendMail: async mail => messages.push(mail),
      }));
      const result = await login(account);
      assert.equal(result.status, 200);
      assert.ok(!('demoOtp' in result.data));
      await OtpSession.updateOne({}, { sentAt: new Date(Date.now() - 61_000) });
      const rotated = await resend(result.data);
      assert.equal(rotated.status, 200);
      assert.ok(!('demoOtp' in rotated.data));
      assert.equal(messages.length, 2);
      assert.equal(messages[1].to, account.email);
      const success = await verify(rotated.data, messages[1].text.match(/\d{6}/)[0]);
      assert.equal(success.status, 200);
      const pending = await login(account);
      await OtpSession.updateOne({}, { demoMode: true });
      assert.equal((await verify(pending.data, messages[2].text.match(/\d{6}/)[0])).status, 401);
      await User.updateOne({ email: account.email }, { isDemo: true });
      assert.equal((await login(account)).status, 401);
      assert.equal((await request(path + 'me', undefined, cookieValue(success))).status, 401);
      assert.equal(messages.length, 3);
    });

    test('SMTP failure returns 503 without leaving a usable challenge', async t => {
      t.mock.method(nodemailer, 'createTransport', () => ({
        sendMail: async () => { throw new Error('SMTP failed'); },
      }));
      const other = { ...account, email: 'other@example.com' };
      await request(path + 'register', { ...other, name: 'Other' });
      const failure = await login(other);
      assert.equal(failure.status, 503);
      assert.ok(!failure.data);
      assert.equal(await OtpSession.countDocuments({ demoMode: false }), 0);
    });
    return;
  }

  test('seed is repeatable, all roles work, staff cannot access admin', async () => {
    await seedUsers();
    await seedUsers();
    assert.equal(await User.countDocuments({ isDemo: true }), 3);
    const { data } = await request('/api/demo/credentials');
    assert.deepEqual(data.credentials, fixtures.map(({ role, email, password }) => ({ role, email, password })));
    for (const fixture of data.credentials) {
      const pending = await login(fixture);
      assert.equal(pending.cookie, null);
      assert.match(pending.data.demoOtp, /^\d{6}$/);
      const success = await verify(pending.data);
      assert.equal(success.data.user.role, fixture.role);
      assert.match(success.cookie, /HttpOnly/);
      assert.match(success.cookie, /SameSite=Lax/);
      const cookie = cookieValue(success);
      const get = route => request(route, undefined, cookie);
      assert.equal((await get(path + 'me')).status, 200);
      assert.equal((await get('/guard/STAFF')).status, fixture.role === 'CUSTOMER' ? 403 : 200);
      assert.equal((await get('/guard/ADMIN')).status, fixture.role === 'ADMIN' ? 200 : 403);
      if (fixture.role === 'ADMIN') {
        await User.updateOne({ email: fixture.email }, { role: 'CUSTOMER' });
        assert.equal((await get('/guard/ADMIN')).status, 403);
      }
      const out = await request(path + 'logout', {}, cookie);
      assert.equal(out.status, 200);
      assert.match(out.cookie, /^vento_session=;/);
      assert.equal((await get(path + 'me')).status, 401);
    }
  });

  test('hashed, expiring OTP is consumed once even with concurrent verification', async () => {
    const { data } = await login(account);
    const row = await OtpSession.collection.findOne({});
    assert.equal(row.expiresAt - row.sentAt, 300_000);
    assert.equal(row.pendingToken, undefined);
    assert.equal(row.otp, undefined);
    assert.match(row.pendingTokenHash, /^[a-f0-9]{64}$/);
    assert.match(row.otpHash, /^[a-f0-9]{64}$/);
    const indexes = await OtpSession.collection.indexes();
    assert.ok(indexes.some(index => index.key.expiresAt && index.expireAfterSeconds === 0));
    const results = await Promise.all([verify(data), verify(data)]);
    assert.deepEqual(results.map(r => r.status).sort(), [200, 401]);
    const expired = await login(account);
    await OtpSession.updateOne({}, { expiresAt: new Date(0) });
    assert.equal((await verify(expired.data)).status, 401);
  });

  test('cooldown and token rotation preserve the five-failure limit', async () => {
    const { data } = await login(account);
    const wrong = code => code === '000000' ? '111111' : '000000';
    assert.equal((await resend(data)).status, 429);
    assert.equal((await verify(data, wrong(data.demoOtp))).status, 401);
    await OtpSession.updateMany({}, { sentAt: new Date(Date.now() - 61_000) });
    const rotated = await resend(data);
    assert.equal(rotated.status, 200);
    assert.notEqual(rotated.data.pendingToken, data.pendingToken);
    assert.equal((await verify(data)).status, 401);
    for (let n = 0; n < 4; n++) {
      assert.equal((await verify(rotated.data, wrong(rotated.data.demoOtp))).status, 401);
    }
    assert.equal((await verify(rotated.data)).status, 401);
    assert.equal((await resend(rotated.data)).status, 401);
  });

  test('disabling a user blocks existing cookies and pending challenges', async () => {
    const staff = fixtures.find(user => user.role === 'STAFF');
    const signedIn = await verify((await login(staff)).data);
    const pending = await login(staff);
    await User.updateOne({ email: staff.email }, { isActive: false });
    assert.equal((await verify(pending.data)).status, 401);
    assert.equal((await login(staff)).status, 401);
    assert.equal((await request(path + 'me', undefined, cookieValue(signedIn))).status, 401);
  });
});
