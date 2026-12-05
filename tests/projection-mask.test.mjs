import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  breakOutgoingHandle, curveProjectionEdge, findProjectionEdge, parseProjectionMask, projectionBounds,
  rectanglePoints, resizeProjectionShape, traceProjectionPath, translateProjectionShape,
} from '../projection-mask.mjs';

const points = [
  { x: 0.1, y: 0.2, hx: 0.05, hy: 0.02 },
  { x: 0.6, y: 0.3, hx: 0.08, hy: -0.03 },
  { x: 0.4, y: 0.7, hx: 0, hy: 0 },
];

test('pen tangents form a cubic curve at the current projection size', () => {
  const commands = [];
  const path = {
    moveTo() {},
    lineTo() {},
    bezierCurveTo(...positions) { commands.push(positions); },
    closePath() { commands.push('closed'); },
  };
  traceProjectionPath(path, points, 1000, 500);
  assert.deepEqual(commands[0].map(Math.round), [150, 110, 520, 165, 600, 150]);
  assert.equal(commands.at(-1), 'closed');
});

test('saved reveal regions and cutouts round-trip with their normalized anchors', () => {
  const mask = { enabled: true, shapes: [{ kind: 'reveal', points }, { kind: 'cutout', points }] };
  assert.deepEqual(parseProjectionMask(JSON.stringify(mask)), mask);
});

test('invalid storage falls back to an unmasked projection', () => {
  assert.deepEqual(parseProjectionMask('{'), { enabled: false, shapes: [] });
  assert.deepEqual(parseProjectionMask('{"enabled":true,"shapes":[{}]}'), { enabled: false, shapes: [] });
});

test('breaking the outgoing pen handle retains the curve into that anchor', () => {
  const commands = [];
  const path = {
    moveTo() {},
    lineTo(...positions) { commands.push(['line', ...positions]); },
    bezierCurveTo(...positions) { commands.push(['curve', ...positions]); },
  };
  const [a, b, c] = points;
  traceProjectionPath(path, [a, breakOutgoingHandle(b), c], 1000, 500, false);
  assert.deepEqual(commands[0].slice(1).map(Math.round), [150, 110, 520, 165, 600, 150]);
  assert.deepEqual(commands[1], ['line', 400, 350]);
});

test('the curve tool bows only the dragged edge of a rectangle', () => {
  const rectangle = rectanglePoints({ x: 0.2, y: 0.3 }, { x: 0.8, y: 0.7 });
  const target = findProjectionEdge(rectangle, { x: 0.5, y: 0.3 }, 1000, 500);
  assert.equal(target.index, 0);
  const curved = curveProjectionEdge(rectangle, target.index, target.t, 0, -0.15);
  assert.ok(Math.abs(projectionBounds(curved).top - 0.15) < 0.000001);
  assert.equal(Math.abs(curved[0].iy), 0);
  assert.equal(curved[1].hy, 0);
  assert.deepEqual(curved.slice(2), rectangle.slice(2));
});

test('whole-shape movement preserves relative anchors and scaling moves both handles', () => {
  const moved = translateProjectionShape(points, 0.25, 0.12);
  assert.ok(Math.abs(moved[0].x - 0.35) < 0.000001);
  assert.ok(Math.abs(moved[1].y - 0.42) < 0.000001);
  assert.equal(moved[1].hx, points[1].hx);
  const resized = resizeProjectionShape(points, { left: 0, top: 0, right: 1, bottom: 1 },
    { left: 0.1, top: 0.2, right: 0.6, bottom: 0.6 });
  assert.ok(Math.abs(resized[0].x - 0.15) < 0.000001);
  assert.ok(Math.abs(resized[1].hy + 0.012) < 0.000001);
  assert.ok(Math.abs(resized[1].iy - 0.012) < 0.000001);
});
