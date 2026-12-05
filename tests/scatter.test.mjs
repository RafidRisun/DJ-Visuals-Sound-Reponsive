import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createScatter } from '../scatter.mjs';

const origin = () => ({ x: 0, y: 0, angle: Math.PI / 4 });
const quiet = new Float32Array(24);

function tone(band, energy) {
  const frequencies = new Float32Array(24);
  frequencies[band] = energy;
  return frequencies;
}

test('a sustained soft note sends its own fragments out without a new attack', () => {
  const scatter = createScatter(origin, () => 0.5);
  const frequencies = tone(4, 0.24);
  let particles;
  for (let i = 0; i < 48; i++) particles = scatter.step(1 / 60, frequencies, 0);
  assert.ok(particles.length >= 2);
  assert.ok(particles.every(particle => particle.band === 4));
  assert.ok(particles.some(particle => Math.hypot(particle.x, particle.y) > 0.17));
});

test('a strong strum releases more fragments than a soft pluck', () => {
  const frequencies = tone(10, 0.5);
  const soft = createScatter(origin, () => 0.5).step(1 / 60, frequencies, 0.2);
  const strong = createScatter(origin, () => 0.5).step(1 / 60, frequencies, 0.85);
  assert.ok(soft.length >= 6);
  assert.ok(strong.length >= 2 * soft.length);
});

test('higher frequencies send smaller fragments farther in the same time', () => {
  const scatter = createScatter(origin, () => 0.5);
  const frequencies = tone(3, 0.5);
  frequencies[21] = 0.5;
  const particles = scatter.step(1 / 60, frequencies, 0.6);
  for (let i = 0; i < 15; i++) scatter.step(1 / 60, quiet, 0);
  const low = particles.find(particle => particle.band === 3);
  const high = particles.find(particle => particle.band === 21);
  assert.ok(low.size > high.size);
  assert.ok(Math.hypot(high.x, high.y) > Math.hypot(low.x, low.y));
});

test('silence creates no new fragments and existing fragments fade away', () => {
  const scatter = createScatter(origin, () => 0.5);
  assert.equal(scatter.step(1 / 60, quiet, 0).length, 0);
  assert.ok(scatter.step(1 / 60, tone(5, 0.6), 0.9).length > 0);
  let particles;
  for (let i = 0; i < 180; i++) particles = scatter.step(1 / 60, quiet, 0);
  assert.equal(particles.length, 0);
});
