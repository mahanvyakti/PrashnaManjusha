import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Loads version.json from packaged app root or monorepo root.
 */
export function loadVersionInfo(searchDirs = []) {
  const candidates = [
    ...searchDirs.map((d) => path.join(d, 'version.json')),
    path.resolve(__dirname, 'version.json'),
    path.resolve(__dirname, '../../../../version.json'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
        return {
          appVersion: String(parsed.appVersion || '1.0.0'),
          schemaVersion: Number(parsed.schemaVersion || 1),
          minCompatibleSchemaVersion: Number(parsed.minCompatibleSchemaVersion || 1),
          releaseChannel: String(parsed.releaseChannel || 'stable'),
          releasedAtIso: String(parsed.releasedAtIso || ''),
          changelogSummary: String(parsed.changelogSummary || ''),
        };
      } catch {
        // fallback below
      }
    }
  }
  return {
    appVersion: '1.0.0',
    schemaVersion: 1,
    minCompatibleSchemaVersion: 1,
    releaseChannel: 'stable',
    releasedAtIso: '',
    changelogSummary: '',
  };
}

/**
 * Resolves persistent user-data, bundled asset, dist, backup, and log directories
 * cleanly across Dev, Installed Production, and USB Portable modes.
 */
export function resolveStoragePaths(options = {}) {
  const env = options.env || process.env;
  const platform = options.platform || process.platform;
  const homeDir = options.homeDir || os.homedir();

  // Detect packaged production layout (<appRoot>/server/devBackendServer.mjs) vs dev monorepo layout
  const defaultRepoRoot = path.resolve(__dirname, '../../../../');
  const packagedAppRoot = env.PM_APP_ROOT ? path.resolve(env.PM_APP_ROOT) : null;
  const isPackagedLayout = Boolean(
    packagedAppRoot ||
      env.PM_PRODUCTION === '1' ||
      fs.existsSync(path.resolve(__dirname, '../dist/index.html'))
  );

  const appRoot =
    options.appRoot ||
    packagedAppRoot ||
    (fs.existsSync(path.resolve(__dirname, '../dist/index.html'))
      ? path.resolve(__dirname, '..')
      : defaultRepoRoot);

  // Portable mode trigger: PM_PORTABLE=1 OR portable.mode file adjacent to appRoot (or parent bundle folder)
  const portableMarkerCandidates = [
    path.join(appRoot, 'portable.mode'),
    path.join(path.dirname(appRoot), 'portable.mode'),
  ];
  const isPortableMode =
    env.PM_PORTABLE === '1' || portableMarkerCandidates.some((p) => fs.existsSync(p));

  let dataDir;
  let mode;

  if (env.PM_DATA_DIR) {
    dataDir = path.resolve(env.PM_DATA_DIR);
    mode = isPortableMode ? 'PORTABLE' : isPackagedLayout ? 'PRODUCTION' : 'DEV';
  } else if (isPortableMode) {
    // Store right next to the portable app bundle (e.g., on a USB drive)
    const bundleParent = fs.existsSync(path.join(path.dirname(appRoot), 'portable.mode'))
      ? path.dirname(appRoot)
      : appRoot;
    dataDir = path.join(bundleParent, 'PrashnaManjushaData');
    mode = 'PORTABLE';
  } else if (isPackagedLayout) {
    if (platform === 'win32') {
      const localAppData = env.LOCALAPPDATA || path.join(homeDir, 'AppData', 'Local');
      dataDir = path.join(localAppData, 'PrashnaManjusha');
    } else if (platform === 'darwin') {
      dataDir = path.join(homeDir, 'Library', 'Application Support', 'PrashnaManjusha');
    } else {
      const xdgData = env.XDG_DATA_HOME || path.join(homeDir, '.local', 'share');
      dataDir = path.join(xdgData, 'PrashnaManjusha');
    }
    mode = 'PRODUCTION';
  } else {
    dataDir = path.join(defaultRepoRoot, 'data');
    mode = 'DEV';
  }

  const dbPath = env.PM_DB_PATH ? path.resolve(env.PM_DB_PATH) : path.join(dataDir, 'prashnamanjusha.sqlite');
  const backupsDir = path.join(dataDir, 'backups');
  const uploadsDir = path.join(dataDir, 'uploads');
  const logsDir = path.join(dataDir, 'logs');
  const runtimeInfoPath = path.join(dataDir, 'runtime.json');

  const bundledAssetsDir = fs.existsSync(path.join(appRoot, 'public', 'assets'))
    ? path.join(appRoot, 'public', 'assets')
    : path.join(defaultRepoRoot, 'public', 'assets');

  const distDir = fs.existsSync(path.join(appRoot, 'dist', 'index.html'))
    ? path.join(appRoot, 'dist')
    : path.join(defaultRepoRoot, 'dist');

  if (options.ensureDirs !== false) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    fs.mkdirSync(backupsDir, { recursive: true });
    fs.mkdirSync(uploadsDir, { recursive: true });
    fs.mkdirSync(logsDir, { recursive: true });
  }

  const versionInfo = loadVersionInfo([appRoot, path.dirname(appRoot), defaultRepoRoot]);

  return {
    mode,
    isPortableMode,
    isPackagedLayout,
    appRoot,
    dataDir,
    dbPath,
    backupsDir,
    uploadsDir,
    logsDir,
    bundledAssetsDir,
    distDir,
    runtimeInfoPath,
    versionInfo,
  };
}
