// Temporary DEV-only evidence collection. Remove the prebuild hook before any release.
const { spawnSync } = require('node:child_process');
const branch = process.env.CF_PAGES_BRANCH || '';
if (branch !== 'dev/audit-hardening-20261211' && process.env.MARIAUXI_AUDIT_LOCAL !== '1') {
  console.log('QA_DEV skipped outside isolated audit environment');
  process.exit(0);
}
const tests = spawnSync('npm', ['test'], { encoding: 'utf8', timeout: 90000 });
for (const line of (tests.stdout || '').split('\n')) {
  if (/^(ok |not ok |# (tests|pass|fail|cancelled|skipped|todo)\b)/.test(line)) console.log('QA_DEV_TEST ' + line.slice(0, 200));
}
console.log('QA_DEV_TEST_EXIT ' + String(tests.status));
const audit = spawnSync('npm', ['audit', '--json'], { encoding: 'utf8', timeout: 90000, maxBuffer: 10 * 1024 * 1024 });
try {
  const data = JSON.parse(audit.stdout || '');
  if (data.error || !data.metadata || !data.vulnerabilities) throw Error('No audit report');
  const items = Object.entries(data.vulnerabilities).map(([name,v]) => ({
    name, severity:v.severity, range:v.range,
    via:(v.via || []).map(x => typeof x==='string'?x:{title:x.title,url:x.url,severity:x.severity,range:x.range}),
    fixAvailable: typeof v.fixAvailable==='object'?{name:v.fixAvailable.name,version:v.fixAvailable.version,isSemVerMajor:v.fixAvailable.isSemVerMajor}:v.fixAvailable
  }));
  console.log('QA_DEV_AUDIT ' + JSON.stringify({ totals:data.metadata.vulnerabilities, items }));
} catch { console.log('QA_DEV_AUDIT_BLOCKED exit=' + String(audit.status)); }
if (tests.status !== 0) process.exitCode = 1;


// Produce a candidate lock in an ephemeral directory, not the checked-out tree.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mariauxi-lock-'));
try {
  for (const file of ['package.json', 'package-lock.json']) fs.copyFileSync(file, path.join(tmp, file));
  const before = JSON.parse(fs.readFileSync(path.join(tmp, 'package-lock.json'), 'utf8'));
  const update = spawnSync('npm', ['update', 'brace-expansion', 'markdown-it', 'ws', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: tmp, encoding: 'utf8', timeout: 90000 });
  console.log('QA_DEV_LOCK_UPDATE_EXIT ' + String(update.status));
  if (update.status === 0) {
    const after = JSON.parse(fs.readFileSync(path.join(tmp, 'package-lock.json'), 'utf8'));
    const delta = Object.fromEntries([...new Set([...Object.keys(before.packages), ...Object.keys(after.packages)])].filter(key => JSON.stringify(before.packages[key]) !== JSON.stringify(after.packages[key])).map(key => [key, after.packages[key] || null]));
    console.log('QA_DEV_LOCK_DELTA ' + JSON.stringify(delta));
    const recheck = spawnSync('npm', ['audit', '--package-lock-only', '--json'], { cwd: tmp, encoding: 'utf8', timeout: 90000, maxBuffer: 10 * 1024 * 1024 });
    try {
      const data = JSON.parse(recheck.stdout || '');
      if (!data.metadata || data.error) throw Error('No report');
      console.log('QA_DEV_LOCK_RECHECK ' + JSON.stringify({ totals: data.metadata.vulnerabilities, affected: Object.keys(data.vulnerabilities || {}) }));
    } catch { console.log('QA_DEV_LOCK_RECHECK_BLOCKED ' + String(recheck.status)); }
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
