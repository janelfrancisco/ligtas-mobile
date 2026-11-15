'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { published, inArea, enabled, kindForAlert, retryDelay, alertRevision } = require('./notificationPolicy');
test('push targeting matches the resident inbox', () => {
  assert.equal(published({ status: 'Draft' }), false);
  assert.equal(published({ status: 'Closed' }), false);
  assert.equal(published({ status: 'Active', expiresAt: '2020-01-01' }), false);
  assert.equal(inArea({ barangayIds: ['barangay_borol_1st'] }, { barangayId: 'Borol 1st' }), true);
  assert.equal(inArea({ barangayIds: ['barangay_borol_1st'] }, { barangayId: 'Wawa' }), false);
  assert.equal(inArea({ coverageArea: 'municipality' }, { barangayId: 'Wawa' }), true);
  assert.equal(kindForAlert({ category: 'Evacuation Notice' }), 'evacuation');
  assert.equal(enabled({ notificationPreferences: { 'Report Updates': false } }, 'report'), false);
  assert.equal(enabled({ disabled: true }, 'alert'), false);
});
test('retries back off and remain bounded', () => {
  assert.equal(retryDelay(1), 60000);
  assert.equal(retryDelay(2), 120000);
  assert.equal(retryDelay(10), 3600000);
});
test('a changed audience or message supersedes old queued deliveries', () => {
  const alert = { title: 'Advisory', description: 'Original text', barangayId: 'wawa', category: 'Flood Warning' };
  const initial = alertRevision('alert-1', alert);
  for (const changed of [{ barangayId: 'borol_1st' }, { description: 'Corrected text' },
    { category: 'Evacuation Notice' }, { coverageArea: 'municipality' }, { expiresAt: '2026-10-01' }]) {
    assert.notEqual(alertRevision('alert-1', { ...alert, ...changed }), initial);
  }
  assert.equal(alertRevision('alert-1', { ...alert, updatedAt: 'irrelevant write' }), initial);
});
test('malformed expiry and empty barangay targeting do not become broadcast alerts', () => {
  assert.equal(published({ status: 'Active', expiresAt: 'invalid-date' }), false);
  assert.equal(inArea({ coverageArea: 'barangay', locationScope: { type: 'barangay', barangayIds: [] } }, { barangayId: 'wawa' }), false);
  assert.equal(inArea({ barangayIds: [''] }, {}), false);
});

test('manual alerts survive stale timestamps and scheduled/deactivated warnings are excluded',()=>{assert.equal(published({status:'published',validityMode:'manual',expiresAt:'2020-01-01'}),true);assert.equal(published({status:'deactivated'}),false);assert.equal(published({status:'published',deactivatedAt:new Date()}),false);assert.equal(published({status:'published',validityMode:'scheduled'}),false);});
