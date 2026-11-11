import test from 'node:test';
import assert from 'node:assert/strict';
import { alertShareMessage, openAlertShareSheet } from '../src/services/alertSharing';
const alert = { title: 'Flood advisory', issuedBy: 'Balagtas MDRRMO', timestamp: 'Nov 11, 2026, 9:00 AM', description: 'Avoid the flooded road.', affectedAreas: ['Santol', 'Wawa'], recommendations: ['Move to higher ground.'], status: 'Expired' };
test('shared alerts preserve actual content, lifecycle status, and emergency guidance', () => {
  const before = JSON.stringify(alert);
  const message = alertShareMessage(alert);
  for (const value of [alert.title, alert.issuedBy, alert.timestamp, alert.description, alert.status, ...alert.affectedAreas, ...alert.recommendations]) assert.ok(message.includes(value));
  assert.equal(JSON.stringify(alert), before);
  assert.ok(!message.includes('https://'));
});
test('sharing omits unavailable optional content without inventing coverage or guidance', () => {
  const message = alertShareMessage({ ...alert, affectedAreas: [], recommendations: [], issuedBy: '', timestamp: '' });
  assert.ok(!message.includes('Affected Areas:'));
  assert.ok(!message.includes('Recommendations:'));
  assert.ok(!message.includes('Issued By:'));
  assert.ok(message.includes(alert.description));
});

test('Android passes the full alert to the native text chooser and surfaces launch failures', async () => {
  const displayId = 'AL-00042';
  await openAlertShareSheet({ ...alert, displayId }, value => value, async (content, options) => {
    assert.equal(content.title, alert.title);
    assert.ok(content.message.includes(displayId));
    assert.ok(content.message.includes(alert.description));
    assert.deepEqual(options, { dialogTitle: 'Share Alert' });
  }, true);
  const failure = new Error('Native share unavailable');
  await assert.rejects(openAlertShareSheet(alert, value => value, async () => { throw failure; }, true), failure);
});
