import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSceneTransition } from '../scene-transition.mjs';

test('the next scene is selected at full black after one second and fades in for one second', () => {
  const selected = [];
  const fade = createSceneTransition(index => selected.push(index));
  fade.queue(2);
  assert.equal(fade.step(0.5), 0.5);
  assert.deepEqual(selected, []);
  assert.equal(fade.step(0.5), 1);
  assert.deepEqual(selected, [2]);
  assert.equal(fade.step(0.5), 0.5);
  assert.equal(fade.step(0.5), 0);
});

test('arrow presses during fade-out update the target without restarting the fade', () => {
  const selected = [];
  const fade = createSceneTransition(index => selected.push(index));
  fade.queue(2);
  fade.step(0.75);
  fade.queue(3);
  assert.equal(fade.target, 3);
  assert.equal(fade.step(0.25), 1);
  assert.deepEqual(selected, [3]);
  fade.cancel();
  assert.equal(fade.target, null);
  assert.equal(fade.step(0), 0);
});
