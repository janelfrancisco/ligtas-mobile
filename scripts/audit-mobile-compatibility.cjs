const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { mkdirSync, writeFileSync } = require('node:fs');
const project = 'ligtas-d7a4c';
async function main() {
  const cli = path.resolve(__dirname, '../node_modules/firebase-tools/lib/bin/firebase.js');
  const login = JSON.parse(execFileSync(process.execPath, [cli, 'login:list', '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
  const token = login.result?.[0]?.tokens?.access_token;
  if (!token) throw new Error('No signed-in project administrator available.');
  async function get(url) {
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error(`Read-only audit request returned HTTP ${response.status}.`);
    return response.json();
  }
  for (const [collection, fields] of Object.entries({ users: ['role', 'barangayId', 'householdId'], households: ['createdBy', 'memberUids', 'barangayId'], reports: ['reporterId', 'barangayId', 'verification', 'status'], evacuationRecords: ['householdId', 'barangayId', 'memberIds', 'status'], alerts: ['status'] })) {
    let pageToken;
    const summary = { count: 0, missing: {}, roles: {}, statuses: {} };
    do {
      const params = new URLSearchParams({ pageSize: '1000' });
      fields.forEach((field) => params.append('mask.fieldPaths', field));
      if (pageToken) params.set('pageToken', pageToken);
      const page = await get(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/${collection}?${params}`);
      for (const item of page.documents ?? []) {
        summary.count++;
        for (const field of fields) if (!item.fields?.[field] || 'nullValue' in item.fields[field]) summary.missing[field] = (summary.missing[field] ?? 0) + 1;
        for (const [field, label] of [['role', 'roles'], ['status', 'statuses']]) {
          const value = item.fields?.[field]?.stringValue;
          if (value) summary[label][value] = (summary[label][value] ?? 0) + 1;
        }
      }
      pageToken = page.nextPageToken;
    } while (pageToken);
    console.log(collection, JSON.stringify(summary));
  }
  try {
    const billing = await get(`https://cloudbilling.googleapis.com/v1/projects/${project}/billingInfo`);
    console.log('billingEnabled:', billing.billingEnabled === true);
  } catch (error) { console.log('Billing status unavailable:', error.message); }
  const releases = await get(`https://firebaserules.googleapis.com/v1/projects/${project}/releases/cloud.firestore`);
  const rule = await get(`https://firebaserules.googleapis.com/v1/${releases.rulesetName}`);
  const source = rule.source.files.map((file) => file.content).join('\n');
  console.log('Deployed rules SHA256:', createHash('sha256').update(source).digest('hex'));
  if (process.argv.includes('--backup-rules')) {
    const directory = path.resolve(__dirname, '../.expo/data-backups');
    mkdirSync(directory, { recursive: true });
    const target = path.join(directory, `access-rules-${Date.now()}.rules`);
    writeFileSync(target, source);
    console.log('Rules backup:', target);
  }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
