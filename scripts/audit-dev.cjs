// Temporary DEV-only evidence collection. Remove the prebuild hook before any release.
const { spawnSync } = require('node:child_process');
const branch = process.env.CF_PAGES_BRANCH || '';
if (!['dev/audit-hardening-20261211','dev/mariauxi-signature-20261211'].includes(branch) && process.env.MARIAUXI_AUDIT_LOCAL !== '1') {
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
