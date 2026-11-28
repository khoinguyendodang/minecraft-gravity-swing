// A smoke test that plays the game the way a person does: opens the title, presses Space, walks,
// mines a block, forces a quarter turn and checks the walker is still on its feet, then reads the
// page's error list. Any console or page error fails the run.
//
//   node tools/playtest.mjs "http://localhost:8080/?seed=11"
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9335;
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

const chrome = (await import('node:child_process')).spawn(
  CHROME,
  ['--headless=new', `--remote-debugging-port=${PORT}`, '--window-size=1280,720', '--hide-scrollbars', 'about:blank'],
  { stdio: 'ignore' },
);

const failures = [];
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures.push(name);
};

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
  const send = (method, params) => client.send(method, params, sessionId);
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    return result?.result?.value;
  };
  const key = (type, code) =>
    send('Input.dispatchKeyEvent', {
      type,
      code,
      key: code.startsWith('Key') ? code.slice(3).toLowerCase() : code,
      windowsVirtualKeyCode: code === 'Space' ? 32 : code === 'KeyD' ? 68 : 0,
    });
  const mouse = (type, x, y, button = 'left') =>
    send('Input.dispatchMouseEvent', { type, x, y, button, buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.navigate', { url });
  await sleep(1500);

  const mode = await evaluate('window.__game?.run.mode');
  check('boots to the title', mode === 'title', String(mode));

  await key('keyDown', 'Space');
  await key('keyUp', 'Space');
  await sleep(400);
  const started = await evaluate('window.__game?.run.mode');
  check('Space starts a run', started === 'play', String(started));

  const x0 = await evaluate('window.__game.player.body.x');
  await key('keyDown', 'KeyD');
  await sleep(700);
  await key('keyUp', 'KeyD');
  const x1 = await evaluate('window.__game.player.body.x');
  check('walking moves the walker', Math.abs(x1 - x0) > 0.3, `${x0?.toFixed(2)} -> ${x1?.toFixed(2)}`);

  // Aim at the block under the walker's feet and hold the left button on it.
  const target = await evaluate(`(() => {
    const g = window.__game;
    const cx = Math.floor(g.player.body.x);
    const cy = Math.floor(g.player.body.y) + 1;
    const wx = ((cx + 0.5) * 30 - g.camera.x) * g.view.zoom;
    const wy = ((cy + 0.5) * 30 - g.camera.y) * g.view.zoom;
    const t = g.turn.state.angle;
    return { x: 640 + wx * Math.cos(t) - wy * Math.sin(t), y: 360 + wx * Math.sin(t) + wy * Math.cos(t), cx, cy };
  })()`);
  const minedBefore = await evaluate('window.__game.run.mined');
  await mouse('mouseMoved', target.x, target.y);
  await mouse('mousePressed', target.x, target.y);
  await sleep(2000);
  await mouse('mouseReleased', target.x, target.y);
  const minedAfter = await evaluate('window.__game.run.mined');
  check('holding the mouse mines a block', minedAfter > minedBefore, `${minedBefore} -> ${minedAfter}`);

  // Force the turn and let the isle roll; the walker must still be inside the isle and healthy.
  await evaluate('window.__game.turn.state.left = 0.02');
  await sleep(2500);
  const afterTurn = await evaluate(`(() => {
    const g = window.__game;
    return { turns: g.turn.state.turns, index: g.turn.state.index, hearts: g.run.hearts, mode: g.run.mode,
      inside: g.player.body.x > 0 && g.player.body.y > 0 && g.player.body.x < g.world.width && g.player.body.y < g.world.height,
      angle: g.turn.state.angle };
  })()`);
  check('the turn swings gravity', afterTurn.turns >= 1, JSON.stringify(afterTurn));
  check('the walker survives the turn', afterTurn.mode === 'play' && afterTurn.hearts >= 1 && afterTurn.inside, JSON.stringify(afterTurn));

  // After the turn, walking still works (no stuck body).
  const xa = await evaluate('window.__game.player.body.x + "," + window.__game.player.body.y');
  await key('keyDown', 'KeyD');
  await sleep(700);
  await key('keyUp', 'KeyD');
  const xb = await evaluate('window.__game.player.body.x + "," + window.__game.player.body.y');
  check('the walker can still move after a turn', xa !== xb, `${xa} -> ${xb}`);

  // The HUD state the judge will see: shards and the pause/restart path.
  await key('keyDown', 'KeyP');
  await key('keyUp', 'KeyP');
  await sleep(250);
  const paused = await evaluate('window.__game.run.mode');
  check('P pauses', paused === 'paused', String(paused));
  await key('keyDown', 'Space');
  await key('keyUp', 'Space');
  await sleep(250);
  check('Space resumes', (await evaluate('window.__game.run.mode')) === 'play');

  // The losing path: the last heart goes and the run ends; Space starts a new isle.
  await evaluate("window.__game.run.hearts = 1; window.__game.player.body.hurt = 0; window.__game.damage(1, 'test fall')");
  const lost = await evaluate('window.__game.run.mode');
  check('the last heart ends the run', lost === 'lost', String(lost));
  await key('keyDown', 'Space');
  await key('keyUp', 'Space');
  await sleep(400);
  const restarted = await evaluate('JSON.stringify({ mode: window.__game.run.mode, shards: window.__game.run.shards, hearts: window.__game.run.hearts })');
  check('Space restarts a fresh isle', restarted.includes('"mode":"play"') && restarted.includes('"shards":0') && restarted.includes('"hearts":3'), restarted);

  // The winning path: the tenth sunstone lifted ends the run as a waking.
  await evaluate(`(() => {
    const g = window.__game;
    g.run.shards = 9;
    const [sx, sy] = g.world.state.shards[0];
    for (let y = g.world.topAt(sx) + 1; y < sy; y += 1) g.world.dig(sx, y);
    g.world.dig(sx + 1, sy);
    g.player.standIn(sx + 1, sy - 1, g.turn.gravity());
    g.digAt(sx, sy);
  })()`);
  await sleep(400);
  const won = await evaluate('JSON.stringify({ mode: window.__game.run.mode, shards: window.__game.run.shards })');
  check('the tenth sunstone wakes the isle', won.includes('"mode":"won"') && won.includes('"shards":10'), won);

  const errors = await evaluate('JSON.stringify(window.__errors)');
  check('no page errors', errors === '[]', errors);
  client.close();
} finally {
  chrome.kill();
}

console.log(failures.length === 0 ? '\nall good' : `\n${failures.length} failed: ${failures.join(', ')}`);
process.exit(failures.length === 0 ? 0 : 1);
