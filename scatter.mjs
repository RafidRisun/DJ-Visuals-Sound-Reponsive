import { frequencyCount } from './audio.mjs';

export function createScatter(origin, random = Math.random) {
  const particles = [];
  const emission = new Float32Array(frequencyCount);
  const weights = new Float32Array(frequencyCount);
  const limit = 480;

  function spawn(band, strength, burst) {
    const start = origin(band, random);
    const pitch = band / (frequencyCount - 1);
    const angle = start.angle + (random() - 0.5) * (burst ? 1.62 : 0.98);
    const speed = (0.32 + pitch * 0.36 + strength * 0.38) * (0.77 + random() * 0.43);
    const life = 1.1 + random() * 0.95 + (1 - pitch) * 0.43;
    particles.push({
      x: start.x,
      y: start.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      angle,
      curl: (random() - 0.5) * 2.5,
      size: (0.010 - pitch * 0.006) * (0.56 + strength * 0.65 + random() * 1.26),
      age: 0,
      life,
      band,
    });
  }

  function step(dt, spectrum, attack) {
    let live = 0;
    const drag = Math.exp(-dt * 0.96);
    for (const particle of particles) {
      particle.age += dt;
      if (particle.age >= particle.life) continue;
      const turn = particle.curl * dt;
      const vx = particle.vx;
      particle.vx = (vx - particle.vy * turn) * drag;
      particle.vy = (particle.vy + vx * turn) * drag;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.angle += particle.curl * dt * 2;
      particles[live++] = particle;
    }
    particles.length = live;

    let totalWeight = 0;
    for (let band = 0; band < frequencyCount; band++) {
      const energy = spectrum[band];
      if (energy > 0.025) {
        emission[band] += dt * (1.5 + energy * 18);
        if (emission[band] >= 1) {
          spawn(band, energy, false);
          emission[band] -= 1;
        }
      } else {
        emission[band] = Math.max(0, emission[band] - dt * 3);
      }
      weights[band] = Math.max(0, energy - 0.025);
      totalWeight += weights[band];
    }

    if (attack > 0) {
      const count = Math.round(9 + attack * 65);
      let band = 0;
      let edge = weights[band];
      for (let i = 0; i < count; i++) {
        const position = ((i + 0.5) / count) * totalWeight;
        while (position >= edge && band < frequencyCount - 1) edge += weights[++band];
        const source = totalWeight > 0 ? band : i % frequencyCount;
        spawn(source, Math.max(attack, spectrum[source]), true);
      }
    }

    if (particles.length > limit) particles.splice(0, particles.length - limit);
    return particles;
  }

  return {
    step,
    clear() {
      particles.length = 0;
      emission.fill(0);
    },
  };
}
