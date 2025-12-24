/* eslint-disable no-console */

const path = require('path');
const { spawn } = require('child_process');
const axios = require('axios');

const SERVER_URL = 'http://127.0.0.1:3000/';

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function isServerUp() {
  try {
    // Keep this cheap and deterministic.
    await axios.get(SERVER_URL, { timeout: 500 });
    return true;
  } catch (err) {
    return false;
  }
}

async function waitForServer({ timeoutMs = 15000, intervalMs = 250 } = {}) {
  const startedAt = Date.now();
  // eslint-disable-next-line no-constant-condition
  while (true) {
    // eslint-disable-next-line no-await-in-loop
    const up = await isServerUp();
    if (up) return;

    if (Date.now() - startedAt > timeoutMs) {
      throw new Error(`Timed out waiting for server at ${SERVER_URL}`);
    }

    // eslint-disable-next-line no-await-in-loop
    await sleep(intervalMs);
  }
}

function runMocha() {
  return new Promise((resolve, reject) => {
    const mochaCli = require.resolve('mocha/bin/mocha');
    const mochaArgs = ['serverApiTest.js', 'sessionInputApiTest.js'];

    const child = spawn(process.execPath, [mochaCli, ...mochaArgs], {
      cwd: __dirname,
      stdio: 'inherit',
      env: process.env,
    });

    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Mocha exited with code ${code}`));
    });
  });
}

function startServer() {
  const serverPath = path.join(__dirname, '..', 'webServer.js');
  return spawn(process.execPath, [serverPath], {
    cwd: path.join(__dirname, '..'),
    stdio: 'inherit',
    env: process.env,
  });
}

async function main() {
  let serverProcess;
  let startedServer = false;

  const alreadyUp = await isServerUp();
  if (alreadyUp) {
    console.log('Server already running; will not start/stop it.');
  } else {
    console.log('Starting webServer.js for tests...');
    serverProcess = startServer();
    startedServer = true;
    await waitForServer();
  }

  try {
    await runMocha();
  } finally {
    if (startedServer && serverProcess) {
      console.log('Stopping webServer.js...');
      serverProcess.kill('SIGTERM');

      // Give it a moment to exit gracefully. If it doesn't, force kill on Windows.
      await sleep(750);
      if (!serverProcess.killed) {
        try {
          if (process.platform === 'win32') {
            // Force kill as a last resort.
            spawn('taskkill', ['/pid', String(serverProcess.pid), '/t', '/f'], {
              stdio: 'ignore',
            });
          } else {
            process.kill(serverProcess.pid, 'SIGKILL');
          }
        } catch (e) {
          // Ignore cleanup errors.
        }
      }
    }
  }
}

main().catch((err) => {
  console.error(err && err.stack ? err.stack : String(err));
  process.exit(1);
});
