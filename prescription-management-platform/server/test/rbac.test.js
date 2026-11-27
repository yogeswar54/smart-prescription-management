const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

// Import auth middleware & utilities
const { generateAccessToken } = require('../src/utils/jwt');
const { authorizeRoles, checkAccountStatus } = require('../src/middleware/auth');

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

  await t.test('checkAccountStatus blocks SUSPENDED accounts with 403', () => {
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

    checkAccountStatus(req, res, next);
    assert.equal(nextCalled, false);
    assert.equal(statusCode, 403);
    assert.match(jsonBody.message, /suspended/i);
  });

  await t.test('checkAccountStatus blocks PENDING_APPROVAL pharmacy accounts', () => {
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

    checkAccountStatus(req, res, next);
    assert.equal(nextCalled, false);
    assert.equal(statusCode, 403);
    assert.match(jsonBody.message, /pending approval/i);
  });

  await t.test('checkAccountStatus allows ACTIVE accounts to proceed', () => {
    const req = { user: { sub: 'u5', role: 'PATIENT', accountStatus: 'ACTIVE' } };
    let nextCalled = false;
    const res = {};
    const next = () => { nextCalled = true; };

    checkAccountStatus(req, res, next);
    assert.equal(nextCalled, true);
  });
});
