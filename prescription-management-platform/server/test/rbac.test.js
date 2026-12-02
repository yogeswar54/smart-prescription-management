const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

// Import auth middleware & utilities
const { generateAccessToken } = require('../src/utils/jwt');
const { authorizeRoles, checkAccountStatus } = require('../src/middleware/auth');
const { User } = require('../src/models/User');

async function withAccountRecord(account, callback) {
  const originalFindById = User.findById;
  User.findById = () => ({
    select() {
      return this;
    },
    lean: async () => account,
  });

  try {
    await callback();
  } finally {
    User.findById = originalFindById;
  }
}

test('RBAC Middleware & Security Validation', async (t) => {
  await t.test('generateAccessToken creates a valid JWT with role claims', () => {
    const payload = { sub: 'user-123', role: 'PATIENT', accountStatus: 'ACTIVE' };
    const token = generateAccessToken(payload);
    assert.ok(typeof token === 'string' && token.length > 20);

    const decoded = jwt.decode(token);
    assert.equal(decoded.sub, 'user-123');
    assert.equal(decoded.role, 'PATIENT');
    assert.equal(decoded.accountStatus, 'ACTIVE');
  });

  await t.test('authorizeRoles grants access to allowed role', () => {
    const middleware = authorizeRoles('PATIENT');
    const req = { user: { sub: 'u1', role: 'PATIENT' } };
    let nextCalled = false;
    const res = {};
    const next = () => { nextCalled = true; };

    middleware(req, res, next);
    assert.equal(nextCalled, true);
  });

  await t.test('authorizeRoles rejects unauthorized role with 403 Forbidden', () => {
    const middleware = authorizeRoles('ADMIN');
    const req = { user: { sub: 'u2', role: 'PATIENT' } };
    let statusCode = null;
    let jsonBody = null;
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(data) {
        jsonBody = data;
        return this;
      },
    };
    let nextCalled = false;
    const next = () => { nextCalled = true; };

    middleware(req, res, next);
    assert.equal(nextCalled, false);
    assert.equal(statusCode, 403);
    assert.equal(jsonBody.success, false);
    assert.match(jsonBody.message, /permission|forbidden/i);
  });

  await t.test('checkAccountStatus blocks SUSPENDED accounts with 403', async () => {
    const req = { user: { sub: 'u3', role: 'PATIENT', accountStatus: 'SUSPENDED' } };
    let statusCode = null;
    let jsonBody = null;
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(data) {
        jsonBody = data;
        return this;
      },
    };
    let nextCalled = false;
    const next = () => { nextCalled = true; };

    await checkAccountStatus(req, res, next);
    assert.equal(nextCalled, false);
    assert.equal(statusCode, 403);
    assert.match(jsonBody.message, /suspended/i);
  });

  await t.test('checkAccountStatus blocks PENDING_APPROVAL pharmacy accounts', async () => {
    const req = { user: { sub: 'u4', role: 'PHARMACY', accountStatus: 'PENDING_APPROVAL' } };
    let statusCode = null;
    let jsonBody = null;
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(data) {
        jsonBody = data;
        return this;
      },
    };
    let nextCalled = false;
    const next = () => { nextCalled = true; };

    await checkAccountStatus(req, res, next);
    assert.equal(nextCalled, false);
    assert.equal(statusCode, 403);
    assert.match(jsonBody.message, /pending approval/i);
  });

  await t.test('checkAccountStatus blocks an account suspended after token issue', async () => {
    await withAccountRecord({ role: 'PATIENT', accountStatus: 'SUSPENDED' }, async () => {
      let statusCode = null;
      let nextCalled = false;
      const req = { user: { sub: 'user-id', role: 'PATIENT', accountStatus: 'ACTIVE' } };
      const res = {
        status(code) {
          statusCode = code;
          return this;
        },
        json() {},
      };

      await checkAccountStatus(req, res, () => { nextCalled = true; });
      assert.equal(statusCode, 403);
      assert.equal(nextCalled, false);
    });
  });

  await t.test('checkAccountStatus rejects deleted accounts', async () => {
    await withAccountRecord(null, async () => {
      let statusCode = null;
      let nextCalled = false;
      const req = { user: { sub: 'user-id', role: 'PATIENT', accountStatus: 'ACTIVE' } };
      const res = {
        status(code) {
          statusCode = code;
          return this;
        },
        json() {},
      };

      await checkAccountStatus(req, res, () => { nextCalled = true; });
      assert.equal(statusCode, 401);
      assert.equal(nextCalled, false);
    });
  });

  await t.test('checkAccountStatus allows an ACTIVE account from the database', async () => {
    await withAccountRecord({ role: 'PATIENT', accountStatus: 'ACTIVE' }, async () => {
      const req = { user: { sub: 'user-id', role: 'PATIENT', accountStatus: 'ACTIVE' } };
      let nextCalled = false;

      await checkAccountStatus(req, {}, () => { nextCalled = true; });
      assert.equal(nextCalled, true);
    });
  });
});
