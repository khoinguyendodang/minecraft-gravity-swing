// Chips, dust and sparks: short-lived specks that give mining, building and a pour something to
// throw. They fall along whatever gravity points at, and fade out.
export function createParticles() {
  const list = [];
  const MAX = 480;

  function burst(x, y, tones, count, spread = 2.4, lift = 2.2, gravity = 1) {
    for (let i = 0; i < count && list.length < MAX; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * spread;
      list.push({
        x: x + (Math.random() - 0.5) * 0.7,
        y: y + (Math.random() - 0.5) * 0.7,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - lift * Math.random(),
        life: 0.45 + Math.random() * 0.5,
        age: 0,
        size: 2 + Math.random() * 3,
        color: tones[Math.floor(Math.random() * tones.length)],
        gravity,
      });
    }
  }

  /** Update along gravity `g`; a fallen chip settles on the first solid tile under it. */
  function update(dt, g, world) {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const p = list[i];
      p.age += dt;
      if (p.age >= p.life) {
        list.splice(i, 1);
        continue;
      }
      p.vx += g.x * 46 * p.gravity * dt;
      p.vy += g.y * 46 * p.gravity * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (world.solid(Math.floor(p.x), Math.floor(p.y))) {
        p.x -= p.vx * dt;
        p.y -= p.vy * dt;
        p.vx *= -0.2;
        p.vy *= -0.2;
      }
    }
  }

  const clear = () => {
    list.length = 0;
  };

  return { list, burst, update, clear };
}
