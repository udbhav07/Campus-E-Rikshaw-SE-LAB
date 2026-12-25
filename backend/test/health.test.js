const { test, before, after } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { startServer } = require('./helpers');

let api;

before(async () => {
  api = await startServer();
});
after(() => api.stop());

test('GET / says the API is running', async () => {
  const res = await request(api.url).get('/');

  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(res.body, { message: 'E-Rickshaw API is running' });
});
