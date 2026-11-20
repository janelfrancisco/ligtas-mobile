const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createActivityHandler, changeActivity } = require('./activityAudit');

test('resident client activity is ignored and official client activity is recorded', async () => {
  let role = 'RESIDENT';
  const entries = [];
  const db = {
    doc: () => ({ get: async () => ({ data: () => ({ role, name: 'Account' }) }) }),
    collection: () => ({ doc: () => ({ create: async record => entries.push(record) }) }),
  };
  const handler = createActivityHandler(db,'reports');
  const event = { authId:'actor',authType:'api_key',id:'event',params:{id:'report'},time:new Date().toISOString(),data:{before:{data:()=>undefined},after:{data:()=>({status:'Pending',type:'flood'})}} };
  await handler(event);
  assert.equal(entries.length,0);
  role = 'BARANGAY_OFFICIAL';
  await handler({...event,id:'official-event'});
  assert.equal(entries.length,1);
  assert.equal(entries[0].actorRole,'BARANGAY_OFFICIAL');
});

test('manual expiration and deactivation produce distinct activity labels', () => {
  const before = {status:'published'};
  assert.equal(changeActivity('alerts',before,{status:'expired'},'alert').action,'alert_expired');
  assert.equal(changeActivity('alerts',before,{status:'deactivated'},'alert').action,'alert_deactivated');
});
