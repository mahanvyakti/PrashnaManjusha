import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Main Electron Process Entry Point (FR-P-001..004, EC-07)
 * Initializes Host Conductor Window, External HDMI Fullscreen Projector Window,
 * and offline native PDF binary export via webContents.printToPDF().
 */
export async function startElectronApp() {
  let electron: any;
  try {
    // @ts-ignore - Dynamic Electron loader for desktop packaging
    electron = await import('electron');
  } catch {
    console.log('[Electron] Electron binary not installed. Running in Web/LAN Gateway mode.');
    return;
  }

  const { app, BrowserWindow, screen, powerSaveBlocker, ipcMain, dialog } = electron;

  let powerSaveId: number | null = null;
  let projectorWindow: any = null;

  const isDev = process.env.NODE_ENV === 'development';
  const devUrl = 'http://localhost:5200';
  const prodPath = path.resolve(__dirname, '../../../../dist/index.html');
  const preloadPath = path.resolve(__dirname, 'preload.cjs');

  const openProjectorOnExternalDisplay = () => {
    const displays = screen.getAllDisplays();
    const primaryDisplay = screen.getPrimaryDisplay();
    const externalDisplay = displays.find((d: any) => d.id !== primaryDisplay.id);
    if (!externalDisplay) return false;

    if (projectorWindow && !projectorWindow.isDestroyed()) {
      projectorWindow.setBounds(externalDisplay.bounds);
      projectorWindow.setFullScreen(true);
      projectorWindow.focus();
      return true;
    }

    projectorWindow = new BrowserWindow({
      x: externalDisplay.bounds.x,
      y: externalDisplay.bounds.y,
      fullscreen: true,
      frame: false,
      title: 'प्रश्नमंजुषा — Live Audience Stage',
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: preloadPath,
      },
    });

    if (isDev) {
      projectorWindow.loadURL(`${devUrl}/#FULL_PROJECTOR`);
    } else {
      projectorWindow.loadFile(prodPath, { hash: 'FULL_PROJECTOR' });
    }

    projectorWindow.on('closed', () => {
      projectorWindow = null;
    });
    return true;
  };

  app.whenReady().then(() => {
    powerSaveId = powerSaveBlocker.start('prevent-display-sleep');

    // 1. Host Conductor Window
    const mainWindow = new BrowserWindow({
      width: 1360,
      height: 860,
      title: 'प्रश्नमंजुषा (PrashnaManjusha) — Conductor Console',
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: preloadPath,
      },
    });

    if (isDev) {
      mainWindow.loadURL(devUrl);
    } else {
      mainWindow.loadFile(prodPath);
    }

    // 2. Projector Audience Window on External HDMI Display (if connected)
    openProjectorOnExternalDisplay();

    // EC-07: HDMI Display Plug/Unplug Resilience
    screen.on('display-added', () => {
      openProjectorOnExternalDisplay();
    });
    screen.on('display-removed', () => {
      if (projectorWindow && !projectorWindow.isDestroyed()) {
        projectorWindow.close();
        projectorWindow = null;
      }
    });

    // IPC: Offline Binary PDF Export via Chromium printToPDF()
    ipcMain.handle(
      'desktop:export-pdf',
      async (_event: any, args: { htmlMarkup: string; suggestedFilename?: string }) => {
        const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
          title: 'Save Offline PDF Document',
          defaultPath: (args.suggestedFilename || 'prashnamanjusha.pdf').replace(/\.html$/i, '.pdf'),
          filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
        });
        if (canceled || !filePath) {
          return { ok: false, canceled: true };
        }

        const pdfWin = new BrowserWindow({
          show: false,
          webPreferences: { nodeIntegration: false, contextIsolation: true },
        });
        try {
          await pdfWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(args.htmlMarkup)}`);
          const pdfBuffer = await pdfWin.webContents.printToPDF({
            printBackground: true,
            preferCSSPageSize: true,
          });
          fs.writeFileSync(filePath, pdfBuffer);
          return { ok: true, filePath };
        } finally {
          pdfWin.close();
        }
      }
    );

    ipcMain.handle('desktop:get-displays', () => {
      const primary = screen.getPrimaryDisplay();
      return screen.getAllDisplays().map((d: any) => ({
        id: d.id,
        isPrimary: d.id === primary.id,
        bounds: d.bounds,
      }));
    });

    ipcMain.handle('desktop:relaunch-projector', () => ({
      ok: openProjectorOnExternalDisplay(),
    }));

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
