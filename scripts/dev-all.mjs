import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const backend = spawn(npmCmd, ['run', 'dev:backend'], {
  stdio: 'inherit',
  shell: isWin,
});

const ui = spawn(npmCmd, ['run', 'dev:ui'], {
  stdio: 'inherit',
  shell: isWin,
});

const stopAll = () => {
  backend.kill();
  ui.kill();
  process.exit(0);
};

process.on('SIGINT', stopAll);
process.on('SIGTERM', stopAll);

backend.on('exit', (code) => {
  if (code && code !== 0) {
    console.error(`[dev-all] Backend exited with code ${code}`);
  }
});

ui.on('exit', (code) => {
  if (code && code !== 0) {
    console.error(`[dev-all] UI exited with code ${code}`);
  }
});
