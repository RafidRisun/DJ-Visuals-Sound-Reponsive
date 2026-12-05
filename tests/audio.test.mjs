import assert from 'node:assert/strict';
import { test } from 'node:test';

const sampleRate = 48000;
const fftSize = 2048;

function frame(volume, tones = []) {
  const waveform = Float32Array.from({ length: fftSize }, (_, i) =>
    Math.sin(2 * Math.PI * 220 * i / sampleRate) * volume);
  const spectrum = new Float32Array(fftSize / 2).fill(-Infinity);
  for (const [hz, decibels] of tones) {
    spectrum[Math.round(hz * fftSize / sampleRate)] = decibels;
  }
  return [waveform, spectrum, sampleRate];
}

async function analyzer() {
  const { createAudioResponse } = await import('../audio.mjs');
  return createAudioResponse();
}

test('quiet room noise produces neither an attack nor sustained glow', async () => {
  const read = await analyzer();
  const result = read(...frame(0.0005), 1 / 60);
  assert.equal(result.attack, 0);
  assert.equal(result.level, 0);
});

test('a strong strum sends a larger pulse than a soft pluck', async () => {
  const soft = (await analyzer())(...frame(0.011), 1 / 60);
  const strong = (await analyzer())(...frame(0.16), 1 / 60);
  assert.ok(soft.attack > 0);
  assert.ok(strong.attack > soft.attack);
});

test('a held note gives one attack and the glow decays back to idle', async () => {
  const read = await analyzer();
  const pluck = frame(0.075);
  assert.ok(read(...pluck, 1 / 60).attack > 0);
  for (let i = 0; i < 30; i++) assert.equal(read(...pluck, 1 / 60).attack, 0);
  const held = read(...pluck, 1 / 60).level;
  const silence = frame(0);
  const fading = read(...silence, 1 / 60).level;
  assert.ok(fading > 0 && fading < held);
  for (let i = 0; i < 119; i++) read(...silence, 1 / 60);
  assert.ok(read(...silence, 1 / 60).level < 0.01);
});

test('frequency energy distinguishes deep notes from bright plucks', async () => {
  const low = (await analyzer())(...frame(0.05, [[110, -32], [1300, -49]]), 1 / 60);
  const high = (await analyzer())(...frame(0.05, [[110, -55], [1300, -32]]), 1 / 60);
  assert.ok(low.bands[0] > low.bands[2]);
  assert.ok(high.bands[2] > high.bands[0]);
});

test('a second loud strum can trigger while the first chord is still ringing', async () => {
  const read = await analyzer();
  const ringing = frame(0.17);
  read(...ringing, 1 / 60, 2);
  for (let i = 0; i < 14; i++) read(...ringing, 1 / 60, 2);
  assert.ok(read(...frame(0.27), 1 / 60, 2).attack > 0);
});

test('simultaneous tones excite their own frequency bands', async () => {
  const read = await analyzer();
  const input = frame(0.12, [[117, -18], [844, -23], [3938, -29]]);
  let result;
  for (let index = 0; index < 15; index++) result = read(...input, 1 / 60);
  assert.equal(result.frequencies.length, 24);
  for (const band of [3, 13, 21]) assert.ok(result.frequencies[band] > 0.2);
  for (const band of [4, 12, 20]) assert.equal(result.frequencies[band], 0);
});

test('background spectrum alone leaves the detailed bands quiet', async () => {
  const read = await analyzer();
  const result = read(...frame(0.0005, [[117, -50], [844, -55]]), 1 / 60);
  assert.deepEqual(Array.from(result.frequencies), Array(24).fill(0));
});
