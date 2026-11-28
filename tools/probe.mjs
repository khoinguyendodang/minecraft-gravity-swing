// A quick probe of the running game over the DevTools protocol: prints the world's shape, the
// camera, gravity, an ASCII map of the blocks around the walker and any page error, so a staged
// scene can be read instead of guessed at.
//   node tools/probe.mjs "http://localhost:8080/?shot=build&seed=7"
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9334;
const [, , url] = process.argv;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function connect(wsUrl) {
  const socket = new WebSocket(wsUrl);
  let nextId = 1;
  const pending = new Map();
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const settle = pending.get(message.id);
      pending.delete(message.id);
      message.error ? settle.reject(new Error(message.error.message)) : settle.resolve(message.result);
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

const summary = `(() => {
  const g = window.__game;
  if (!g) return 'no game';
  let solid = 0;
  for (const v of g.world.cells) if (v) solid += 1;
  return JSON.stringify({
    mode: g.run.mode, solid, spawn: g.world.state.spawn,
    camera: { x: Math.round(g.camera.x), y: Math.round(g.camera.y) },
    player: { x: g.player.body.x.toFixed(2), y: g.player.body.y.toFixed(2), grounded: g.player.body.grounded },
    gravity: g.turn.gravity(), angle: g.turn.state.angle.toFixed(3),
    shards: g.run.shards, hearts: g.run.hearts, spot: window.__shotSpot, errors: window.__errors,
  });
})()`;

const map = `(() => {
  const g = window.__game;
  const chars = ['.', 'M', 'L', 'B', 'g', '$', 'A'];
  const px = Math.round(g.player.body.x);
  const py = Math.round(g.player.body.y);
  const theta = g.turn.state.angle;
  // Print the grid in screen order: the rows the camera lays down, so a shot reads the same way.
  const ct = Math.cos(theta), st = Math.sin(theta);
  let out = 'screen up is -y here; rows are screen rows, columns screen columns\\n';
  for (let row = -9; row <= 9; row += 1) {
    let line = '';
    for (let col = -14; col <= 14; col += 1) {
      const x = Math.round(px + col * ct - row * st);
      const y = Math.round(py + col * st + row * ct);
      line += chars[g.world.get(x, y)] ?? '?';
    }
    out += line + '\\n';
  }
  return out;
})()`;

const chrome = (await import('node:child_process')).spawn(
  CHROME,
  ['--headless=new', `--remote-debugging-port=${PORT}`, '--window-size=1280,720', '--hide-scrollbars', 'about:blank'],
  { stdio: 'ignore' },
);

try {
  let ws = null;
  for (let i = 0; i < 120 && !ws; i += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (response.ok) ws = (await response.json()).webSocketDebuggerUrl;
    } catch {
      await sleep(250);
    }
  }
  const client = connect(ws);
  await client.ready;
  const { targetId } = await client.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await client.send('Target.attachToTarget', { targetId, flatten: true });
  await client.send('Page.enable', {}, sessionId);
  await client.send('Page.navigate', { url }, sessionId);
  await sleep(2500);
  const result = await client.send('Runtime.evaluate', { expression: summary, returnByValue: true }, sessionId);
  console.log(result.result.value);
  const grid = await client.send('Runtime.evaluate', { expression: map, returnByValue: true }, sessionId);
  console.log(grid.result.value);
  client.close();
} finally {
  chrome.kill();
}
