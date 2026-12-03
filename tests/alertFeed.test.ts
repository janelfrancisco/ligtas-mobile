import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mobileAlertStatus, alertDateRange, matchesAlertDate } from '../src/services/alertFeed';
import { projectAlertEntries } from '../src/services/alertCache';

test('active, manually expired and automatically expired alerts remain distinct from deactivated alerts', () => {
  const now = Date.parse('2026-11-20T04:00:00Z');
  assert.equal(mobileAlertStatus({status:'published',validityMode:'manual'},now),'Active');
  assert.equal(mobileAlertStatus({status:'expired',validityMode:'manual',publishedAt:new Date(now-1000)},now),'Expired');
  assert.equal(mobileAlertStatus({status:'expired',publishedAt:null},now),null);
  assert.equal(mobileAlertStatus({status:'expired'},now),null);
  assert.equal(mobileAlertStatus({status:'published',expiresAt:new Date(now)},now),'Expired');
  assert.equal(mobileAlertStatus({status:'deactivated'},now),null);
  assert.equal(mobileAlertStatus({status:'published',deactivatedAt:new Date(now)},now),null);
  assert.equal(mobileAlertStatus({status:'draft'},now),null);
  assert.equal(mobileAlertStatus({status:'published',validityMode:'scheduled',expiresAt:'invalid'},now),null);
});

test('cached expiry keeps the record and moves it below active alerts', () => {
  const now = 1000;
  const base = {title:'Alert',description:'Instructions',category:'Weather' as const,source:'LGU' as const,timestamp:'Today'};
  const entries = projectAlertEntries([
    {alert:{...base,id:'expired',publishedAt:900},expiresAt:1000},
    {alert:{...base,id:'older-active',publishedAt:700},expiresAt:null},
    {alert:{...base,id:'newer-active',publishedAt:800},expiresAt:1100},
  ],now);
  assert.deepEqual(entries.map(item=>[item.alert.id,item.alert.status]),[['newer-active','Active'],['older-active','Active'],['expired','Expired']]);
  assert.equal(projectAlertEntries(entries,1100).at(-1)?.alert.id,'newer-active');
});

test('preset and custom dates use Manila calendar days and include both range endpoints', () => {
  const now = Date.parse('2026-11-19T16:30:00Z'); // November 20 in Manila.
  const today = alertDateRange('Today','','',now);
  assert.equal(matchesAlertDate(Date.parse('2026-11-19T16:00:00Z'),today),true);
  assert.equal(matchesAlertDate(Date.parse('2026-11-19T15:59:59Z'),today),false);
  assert.equal(matchesAlertDate(Date.parse('2026-11-20T16:00:00Z'),today),false);
  const week = alertDateRange('Last 7 Days','','',now);
  assert.equal(matchesAlertDate(Date.parse('2026-11-13T16:00:00Z'),week),true);
  assert.equal(matchesAlertDate(Date.parse('2026-11-13T15:59:59Z'),week),false);
  const month = alertDateRange('Last 30 Days','','',now);
  assert.equal(month.end! - month.start!,30*86400000);
  const custom = alertDateRange('Custom Date Range','2026-11-01','2026-11-02',now);
  assert.equal(matchesAlertDate(Date.parse('2026-11-02T15:59:59Z'),custom),true);
  assert.equal(matchesAlertDate(Date.parse('2026-11-02T16:00:00Z'),custom),false);
  assert.ok(alertDateRange('Custom Date Range','2026-02-30','2026-03-01').error);
  assert.ok(alertDateRange('Custom Date Range','2026-11-20','2026-11-01').error);
  assert.equal(matchesAlertDate(null,alertDateRange('All Dates')),true);
  assert.equal(matchesAlertDate(null,today),false);
});
