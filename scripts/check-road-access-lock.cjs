const { execFileSync } = require('node:child_process');
const { createHash, randomUUID } = require('node:crypto');
const { readFileSync, mkdirSync, writeFileSync } = require('node:fs');
const path = require('node:path');

const project = 'ligtas-d7a4c';
const root = path.resolve(__dirname, '..');
const hash = (value) => createHash('sha256').update(value).digest('hex');

async function main() {
  const cli = path.join(root, 'node_modules/firebase-tools/lib/bin/firebase.js');
  const login = JSON.parse(execFileSync(process.execPath, [cli, 'login:list', '--json'], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  }));
  const token = login.result?.[0]?.tokens?.access_token;
  if (!token) throw new Error('No signed-in project administrator is available.');
  async function rulesGet(url) {
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error(`Rules-only request failed: HTTP ${response.status}.`);
    return response.json();
  }
  const release = await rulesGet(`https://firebaserules.googleapis.com/v1/projects/${project}/releases/cloud.firestore`);
  const ruleset = await rulesGet(`https://firebaserules.googleapis.com/v1/${release.rulesetName}`);
  if (ruleset.source?.files?.length !== 1) throw new Error('Unexpected rules source; stopped without deploying.');
  const source = ruleset.source.files[0].content;
  const local = readFileSync(path.join(root, 'firestore.rules'), 'utf8');
  if (hash(source) !== hash(local)) throw new Error('Live rules differ from the local file. Do not deploy until the difference is reviewed.');
  console.log(`Live/local rules match: ${hash(source)}`);

  if (process.argv.includes('--backup')) {
    const directory = path.join(root, '.expo/data-backups');
    mkdirSync(directory, { recursive: true });
    const target = path.join(directory, `before-road-lock-${Date.now()}.rules`);
    writeFileSync(target, source, { flag: 'wx' });
    console.log(`Rules-only backup: ${target}`);
    return;
  }

  if (!/match \/roadConditions\/\{id\}\s*\{\s*allow read, write: if false;\s*\}/.test(source)) {
    throw new Error('The deployed source does not contain the expected temporary lock.');
  }
  // A random, nonexistent target checks access without listing real documents.
  const document = `projects/${project}/databases/(default)/documents/roadConditions/__access_check_${randomUUID()}`;
  const probes = [
    { name: 'Unauthenticated document read', url: `https://firestore.googleapis.com/v1/${document}` },
    { name: 'Unauthenticated filtered query', url: `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents:runQuery`,
      body: { structuredQuery: { select: { fields: [{ fieldPath: '__name__' }] }, from: [{ collectionId: 'roadConditions' }],
        where: { fieldFilter: { field: { fieldPath: '__name__' }, op: 'EQUAL', value: { referenceValue: document } } }, limit: 1 } } },
  ];
  for (const probe of probes) {
    const response = await fetch(probe.url, { method: probe.body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json' }, body: probe.body ? JSON.stringify(probe.body) : undefined,
      signal: AbortSignal.timeout(20000) });
    if (response.status !== 403) throw new Error(`${probe.name}: expected HTTP 403, got ${response.status}. Access denial is not confirmed.`);
    const result = await response.json();
    if (result.error?.status !== 'PERMISSION_DENIED') throw new Error(`${probe.name}: response was not a permission denial.`);
    console.log(`${probe.name}: PERMISSION_DENIED (HTTP 403)`);
  }
  console.log('No live document writes, document listings, account changes, or credential output were performed.');
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
