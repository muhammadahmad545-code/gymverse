const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const express = require('express');
const mongoose = require('mongoose');
const request = require('supertest');
const settings = require('../../vercel.json');
const handler = require('../../api/index');
const { serveSite } = require('../src/web');
const { madeUp } = require('../src/services/email');
const { Email } = require('../src/models/misc');
const { makeUser } = require('./helpers');

describe('the live site on Vercel', () => {
  const live = () => request(http.createServer(handler));

  test('answers for every API address', async () => {
    const health = await live().get('/api/health');
    expect(health.body.data).toMatchObject({ status: 'ok', database: 'connected' });
    expect((await live().get('/api/programs?limit=1')).status).toBe(200);
    expect((await live().post('/api/auth/login').send({ email: 'nobody@test.dev', password: 'Wrong1234' })).status).toBe(401);
    expect((await live().get('/api/nothing')).status).toBe(404);
  });

  test('the daily address sends each reminder once', async () => {
    const renewsAt = new Date(Date.now() + 2 * 86400000);
    const { user } = await makeUser({ membership: { plan: new mongoose.Types.ObjectId(), billing: 'monthly', status: 'active', renewsAt } });
    for (let i = 0; i < 2; i += 1) expect((await live().get(settings.crons[0].path)).status).toBe(200);
    expect(await Email.countDocuments({ to: user.email })).toBe(1);
  });

  test('the daily address puts back a missing index', async () => {
    const users = mongoose.model('User').collection;
    await users.dropIndex('email_1');
    expect((await live().get(settings.crons[0].path)).status).toBe(200);
    expect((await users.indexes()).find((index) => index.name === 'email_1')).toMatchObject({ unique: true });
  });

  test('its pages are as well protected as on any other server', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gymverse-test-'));
    fs.writeFileSync(path.join(dir, 'index.html'), '<app-root></app-root>');
    const app = express();
    serveSite(app, dir);
    const { headers } = await request(app).get('/');
    const onVercel = Object.fromEntries(settings.headers[0].headers.map((h) => [h.key, h.value]));
    expect(onVercel['content-security-policy']).toBeTruthy();
    for (const [key, value] of Object.entries(onVercel)) expect([key, headers[key]]).toEqual([key, value]);
  });

  test('made-up people never get real email', () => {
    for (const to of ['member@gymverse.demo', 'reader.one@example.com']) expect(madeUp(to)).toBe(true);
    for (const to of ['someone@gmail.com', 'me@notexample.com', 'a@example.com.pk']) expect(madeUp(to)).toBe(false);
  });
});
