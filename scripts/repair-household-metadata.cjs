const { execFileSync } = require('node:child_process');
const { mkdirSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const project = 'ligtas-d7a4c';
const apply = process.argv.includes('--apply');
const base = `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents`;
async function main() {
  const cli = path.resolve(__dirname, '../node_modules/firebase-tools/lib/bin/firebase.js');
  const login = JSON.parse(execFileSync(process.execPath, [cli, 'login:list', '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
  const token = login.result?.[0]?.tokens?.access_token;
  if (!token) throw new Error('No signed-in administrator available.');
  async function request(url, method = 'GET', body) {
    const response = await fetch(url, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error(`Repair request returned HTTP ${response.status}. No retry or overwrite was attempted.`);
    return response.json();
  }
  async function list(name) {
    const docs = []; let cursor;
    do {
      const params = new URLSearchParams({ pageSize: '1000' });
      if (cursor) params.set('pageToken', cursor);
      const page = await request(`${base}/${name}?${params}`);
      docs.push(...(page.documents ?? [])); cursor = page.nextPageToken;
    } while (cursor);
    return docs;
  }
  const users = await list('users');
  const areas = new Set((await list('barangays')).map((doc) => doc.name.split('/').pop()));
  const households = await list('households');
  const plans = [];
  let unresolved = 0;
  for (const household of households) {
    const data = household.fields;
    const ownerId = data.createdBy?.stringValue;
    const owner = users.find((user) => user.name.split('/').pop() === ownerId);
    if (!owner) { unresolved++; continue; }
    const id = household.name.split('/').pop();
    const fields = {};
    if (!data.barangayId?.stringValue) {
      const area = owner.fields.barangayId?.stringValue;
      if (area && areas.has(area)) fields.barangayId = { stringValue: area };
      else { unresolved++; continue; }
    }
    if (!data.memberUids?.arrayValue) {
      const linked = users.filter((user) => user.fields.householdId?.stringValue === id).map((user) => user.name.split('/').pop());
      fields.memberUids = { arrayValue: { values: [...new Set([ownerId, ...linked])].map((value) => ({ stringValue: value })) } };
    }
    if (Object.keys(fields).length) plans.push({ household, fields });
  }
  console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run', total: households.length, repairable: plans.length, needsAdministratorReview: unresolved }));
  if (!apply || !plans.length) return;
  const backupDir = path.resolve(__dirname, '../.expo/data-backups');
  mkdirSync(backupDir, { recursive: true });
  const backup = path.join(backupDir, `households-${Date.now()}.json`);
  writeFileSync(backup, JSON.stringify(plans.map((plan) => plan.household), null, 2));
  for (const { household, fields } of plans) {
    const params = new URLSearchParams({ 'currentDocument.updateTime': household.updateTime });
    Object.keys(fields).forEach((field) => params.append('updateMask.fieldPaths', field));
    await request(`https://firestore.googleapis.com/v1/${household.name}?${params}`, 'PATCH', { fields });
  }
  console.log(`Repaired ${plans.length} household metadata records. Backup: ${backup}`);
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
