// Screenshot tool for the entry: drives headless Chrome over the DevTools protocol (no dependency,
// Node's own WebSocket and fetch), waits for the game's window.__shotReady and saves a JPEG.
//
//   node tools/shoot.mjs "http://localhost:8080/?shot=play&seed=7" screenshots/2-play.jpg
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9333;
const [, , url, outPath, widthArg, heightArg] = process.argv;
const width = Number(widthArg) || 1280;
const height = Number(heightArg) || 720;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function launch() {
  const profile = mkdtempSync(join(tmpdir(), 'turnstone-shot-'));
  const child = spawn(
    CHROME,
    [
      '--headless=new',
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${profile}`,
      `--window-size=${width},${height}`,
      '--hide-scrollbars',
      '--allow-file-access-from-files',
      '--force-device-scale-factor=1',
      '--disable-extensions',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  return child;
}

async function waitForDevtools() {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (response.ok) return (await response.json()).webSocketDebuggerUrl;
    } catch {
      // Chrome is still starting.
    }
    await sleep(250);
  }
  throw new Error('chrome never opened the debugging port');
}

function connect(wsUrl) {
  const socket = new WebSocket(wsUrl);
  let nextId = 1;
  const pending = new Map();
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    }
  });
  const ready = new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve);
    socket.addEventListener('error', reject);
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  return { ready, send, close: () => socket.close() };
}

async function main() {
  const chrome = launch();
  try {
    const client = connect(await waitForDevtools());
    await client.ready;
    const { targetId } = await client.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await client.send('Target.attachToTarget', { targetId, flatten: true });
    const send = (method, params) => client.send(method, params, sessionId);
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url });

    let ready = false;
    for (let attempt = 0; attempt < 200; attempt += 1) {
      await sleep(100);
      const result = await send('Runtime.evaluate', { expression: 'window.__shotReady === true', returnByValue: true });
      if (result?.result?.value === true) {
        ready = true;
        break;
      }
      const failed = await send('Runtime.evaluate', {
        expression: "(window.__shotError || (document.querySelector('canvas') ? '' : 'no canvas'))",
        returnByValue: true,
      });
      if (failed?.result?.value) throw new Error(`page problem: ${failed.result.value}`);
    }
    if (!ready) throw new Error('window.__shotReady never became true');
    await sleep(400);
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 86, fromSurface: true });
    mkdirSync(outPath.split('/').slice(0, -1).join('/') || '.', { recursive: true });
    writeFileSync(outPath, Buffer.from(shot.data, 'base64'));
    const { result } = await send('Runtime.evaluate', {
      expression: 'JSON.stringify({ w: innerWidth, h: innerHeight, errors: window.__errors ?? [] })',
      returnByValue: true,
    });
    console.log(`${outPath} written  ${result?.value ?? ''}`);
    client.close();
  } finally {
    chrome.kill();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
