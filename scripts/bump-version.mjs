import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const versionPath = path.join(repoRoot, 'version.json');
const pkgPath = path.join(repoRoot, 'package.json');
const changelogPath = path.join(repoRoot, 'CHANGELOG.md');

const args = process.argv.slice(2);
const level = args.find((a) => ['patch', 'minor', 'major'].includes(a)) || 'patch';
const bumpSchema = args.includes('--schema');
const dryRun = args.includes('--dry-run');
const noteIdx = args.indexOf('--note');
const note = noteIdx >= 0 && args[noteIdx + 1] ? args[noteIdx + 1].trim() : `Release ${level} update`;

const versionJson = JSON.parse(fs.readFileSync(versionPath, 'utf8'));
const pkgJson = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

const [maj, min, pat] = String(versionJson.appVersion || '1.0.0')
  .split('.')
  .map((n) => Number.parseInt(n, 10) || 0);

let nextVersion = `${maj}.${min}.${pat + 1}`;
if (level === 'minor') nextVersion = `${maj}.${min + 1}.0`;
if (level === 'major') nextVersion = `${maj + 1}.0.0`;

const nextSchema = bumpSchema ? Number(versionJson.schemaVersion || 1) + 1 : Number(versionJson.schemaVersion || 1);
const nowIso = new Date().toISOString();
const today = nowIso.slice(0, 10);

const nextVersionJson = {
  ...versionJson,
  appVersion: nextVersion,
  schemaVersion: nextSchema,
  releasedAtIso: nowIso,
  changelogSummary: note,
};

if (dryRun) {
  console.log(
    JSON.stringify(
      {
        dryRun: true,
        fromVersion: versionJson.appVersion,
        toVersion: nextVersion,
        fromSchema: versionJson.schemaVersion,
        toSchema: nextSchema,
        note,
      },
      null,
      2
    )
  );
  process.exit(0);
}

fs.writeFileSync(versionPath, `${JSON.stringify(nextVersionJson, null, 2)}\n`, 'utf8');
pkgJson.version = nextVersion;
fs.writeFileSync(pkgPath, `${JSON.stringify(pkgJson, null, 2)}\n`, 'utf8');

const entry = `\n## v${nextVersion} (Schema v${nextSchema}) — ${today}\n- ${note}\n`;
const existingChangelog = fs.existsSync(changelogPath)
  ? fs.readFileSync(changelogPath, 'utf8')
  : '# PrashnaManjusha Release Changelog\n';
const firstHeaderIdx = existingChangelog.indexOf('\n## ');
const updatedChangelog =
  firstHeaderIdx >= 0
    ? existingChangelog.slice(0, firstHeaderIdx) + entry + existingChangelog.slice(firstHeaderIdx)
    : existingChangelog + entry;
fs.writeFileSync(changelogPath, updatedChangelog, 'utf8');

console.log(`[version:bump] Bumped v${versionJson.appVersion} -> v${nextVersion} (Schema v${nextSchema})`);
if (bumpSchema) {
  console.log(
    `[version:bump] REMINDER: Add migration v${nextSchema} in packages/app-desktop/src/main/MigrationEngine.mjs and add an upgrade test!`
  );
}
