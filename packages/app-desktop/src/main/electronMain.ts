import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Main Electron Process Entry Point (FR-P-001..004, EC-07)
 * Initializes Host Main Window (Conductor Console) and secondary Fullscreen Projector Window.
 */
export async function startElectronApp() {
  let electron: any;
  try {
    electron = await import('electron');
  } catch {
    console.log('[Electron] Electron binary not installed. Running in Web/LAN Gateway mode.');
    return;
  }

  const { app, BrowserWindow, screen, powerSaveBlocker } = electron;

  // Prevent display sleep during quiz (FR-P-001)
  let powerSaveId: number | null = null;
  app.whenReady().then(() => {
    powerSaveId = powerSaveBlocker.start('prevent-display-sleep');

    const displays = screen.getAllDisplays();
    const primaryDisplay = screen.getPrimaryDisplay();
    const externalDisplay = displays.find((d: any) => d.id !== primaryDisplay.id);

    // 1. Host Conductor Window
    const mainWindow = new BrowserWindow({
      width: 1280,
      height: 800,
      title: 'प्रश्नमंजुषा (PrashnaManjusha) — Conductor Console',
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
      },
    });

    const isDev = process.env.NODE_ENV === 'development';
    const devUrl = 'http://localhost:5173';
    const prodPath = path.resolve(__dirname, '../../../../dist/index.html');

    if (isDev) {
      mainWindow.loadURL(devUrl);
    } else {
      mainWindow.loadFile(prodPath);
    }

    // 2. Projector Audience Window (Extended Screen)
    if (externalDisplay) {
      const projectorWindow = new BrowserWindow({
        x: externalDisplay.bounds.x,
        y: externalDisplay.bounds.y,
        fullscreen: true,
        frame: false,
        title: 'प्रश्नमंजुषा — Live Audience Stage',
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
        },
      });

      if (isDev) {
        projectorWindow.loadURL(`${devUrl}#projector`);
      } else {
        projectorWindow.loadFile(prodPath, { hash: 'projector' });
      }
    }

    app.on('window-all-closed', () => {
      if (powerSaveId !== null) {
        powerSaveBlocker.stop(powerSaveId);
      }
      if (process.platform !== 'darwin') {
        app.quit();
      }
    });
  });
}

// Auto-run if executed directly by Electron
if (process.versions.electron) {
  startElectronApp();
}
