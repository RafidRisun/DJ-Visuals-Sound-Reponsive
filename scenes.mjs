import { frequencyCount } from './audio.mjs';
import { createOpticalScenes } from './optical-scenes.mjs';
import { createSpectralBloom } from './spectral-bloom.mjs';
import { createPrismaticVortex } from './prismatic-vortex.mjs';
import { createLedDrift, createStarTunnel } from './light-scenes.mjs';

const TAU = Math.PI * 2;
export const sceneNames = [
  'Glowing Branches', 'Cut Paper', 'Prism 3D', 'Tidal Waves', 'Spiral Galaxy', 'Kaleidoscope',
  'Refracted Bloom', 'Chromatic Signal', 'Stage Sun', 'Pixel Flower',
  'Spectral Bloom', 'Prismatic Vortex', 'Star Tunnel', 'LED Drift',
];
export const sceneKeys = '1234567890BVTD';

function seededRandom() {
  let state = 81341;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function atmosphere(context, w, h, center, edge) {
  const light = context.createRadialGradient(0, 0, 0, 0, 0, Math.hypot(w, h) * 0.5);
  light.addColorStop(0, center);
  light.addColorStop(1, edge);
  context.fillStyle = light;
  context.fillRect(-w / 2, -h / 2, w, h);
}

function point(context, x, y, radius) {
  context.beginPath();
  context.arc(x, y, radius, 0, TAU);
  context.fill();
}

function cutPaper(context, w, h, spectrum, time) {
  atmosphere(context, w, h, '#29263f', '#080a22');
  const palette = ['#ffb12d', '#f64b50', '#5268ff', '#ffe8b6'];
  const bands = frequencyCount * 2;
  for (let index = bands - 1; index >= 0; index--) {
    const band = index % frequencyCount;
    const energy = spectrum[band];
    const ring = 0.24 + index / bands * 0.82;
    const angle = index * 2.39996 + Math.sin(time * 0.42 + index) * 0.08 + energy * 0.16;
    const x = Math.cos(angle) * w * 0.43 * (ring + energy * 0.14);
    const y = Math.sin(angle) * h * 0.46 * (ring + energy * 0.13);
    const size = (22 + ring * 48) * (0.8 + energy * 1.5);
    context.save();
    context.translate(x, y);
    context.rotate(angle + Math.PI * 0.5 + energy * 0.6);
    context.fillStyle = palette[index % palette.length];
    context.globalAlpha = 0.63 + energy * 0.37;
    context.shadowColor = '#030311';
    context.shadowOffsetY = 7;
    context.shadowBlur = 10;
    context.beginPath();
    if (index % 4 === 0) {
      context.moveTo(0, size * 0.4);
      for (let fold = 0; fold <= 8; fold++) {
        const tilt = -2.42 + fold * 0.21;
        context.lineTo(Math.cos(tilt) * size, Math.sin(tilt) * size);
      }
      context.fill();
      context.shadowColor = 'transparent';
      for (let fold = 0; fold < 8; fold++) {
        const tilt = -2.42 + fold * 0.21;
        context.beginPath();
        context.moveTo(0, size * 0.4);
        context.lineTo(Math.cos(tilt) * size, Math.sin(tilt) * size);
        context.lineTo(Math.cos(tilt + 0.10) * size, Math.sin(tilt + 0.10) * size);
        context.fillStyle = fold % 2 ? '#72340438' : '#ffe9a540';
        context.fill();
      }
    } else if (index % 4 === 1) {
      context.moveTo(-size * 0.19, size * 0.62);
      context.lineTo(size * 0.12, size * 0.62);
      context.lineTo(size * 0.27, -size * 0.64);
      context.lineTo(-size * 0.24, -size * 0.55);
      context.fill();
    } else if (index % 4 === 2) {
      context.moveTo(0, -size * 0.6);
      context.lineTo(size * 0.57, size * 0.45);
      context.lineTo(-size * 0.47, size * 0.31);
      context.fill();
    } else {
      context.lineWidth = size * 0.2;
      context.moveTo(-size * 0.62, size * 0.21);
      for (let step = 1; step < 6; step++) {
        context.lineTo((step * 0.24 - 0.62) * size, (step % 2 ? -0.2 : 0.21) * size);
      }
      context.strokeStyle = context.fillStyle;
      context.stroke();
    }
    context.restore();
  }
}

function makePrism() {
  const vertices = [];
  const edges = [];
  for (let index = 0; index < 8; index++) {
    vertices.push([index & 1 ? 1 : -1, index & 2 ? 1 : -1, index & 4 ? 1 : -1]);
    for (const bit of [1, 2, 4]) {
      if ((index & bit) === 0) edges.push([index, index | bit]);
    }
  }

  return (context, w, h, spectrum, time, impulse) => {
    atmosphere(context, w, h, '#1e1641', '#030615');
    context.globalCompositeOperation = 'lighter';
    const radius = Math.min(w, h) * 0.18;
    for (let shell = 5; shell >= 0; shell--) {
      const angle = time * (0.19 + shell * 0.027) + shell * 0.24;
      const pitch = time * 0.17 + shell * 0.43;
      const points = vertices.map(([x, y, z], index) => {
        const energy = spectrum[(index + shell * 4) % frequencyCount];
        const depth = z * Math.cos(angle) + x * Math.sin(angle);
        const height = y * Math.cos(pitch) - depth * Math.sin(pitch);
        const distance = y * Math.sin(pitch) + depth * Math.cos(pitch);
        const size = radius * (0.45 + shell * 0.22 + 0.23 * energy + impulse * 0.13);
        const perspective = size / (1.38 - distance * 0.25);
        return [(x * Math.cos(angle) - z * Math.sin(angle)) * perspective, height * perspective, energy];
      });
      for (let index = 0; index < edges.length; index++) {
        const [a, b] = edges[index];
        const energy = spectrum[(index * 2 + shell) % frequencyCount];
        const hue = 177 + shell * 22 + energy * 57;
        context.strokeStyle = 'hsla(' + hue + ', 95%, 67%, ' + (0.21 + energy * 0.75) + ')';
        context.lineWidth = 1.3 + energy * 4;
        context.beginPath();
        context.moveTo(points[a][0], points[a][1]);
        context.lineTo(points[b][0], points[b][1]);
        context.stroke();
      }
      for (const [x, y, energy] of points) {
        context.fillStyle = 'rgba(116, 213, 255, ' + (0.15 + energy * 0.7) + ')';
        point(context, x, y, 1.8 + energy * 7);
      }
    }
  };
}

function tidalWaves(context, w, h, spectrum, time, impulse) {
  atmosphere(context, w, h, '#13234a', '#020b17');
  context.globalCompositeOperation = 'lighter';
  for (let row = 0; row < frequencyCount; row++) {
    const ratio = row / (frequencyCount - 1);
    const energy = spectrum[frequencyCount - 1 - row];
    const center = -h * 0.25 + h * 0.53 * ratio;
    const amplitude = h * (0.028 + ratio * 0.1 + energy * 0.19 + impulse * 0.018);
    const hue = 264 - ratio * 105 + energy * 35;
    const line = context.createLinearGradient(-w / 2, 0, w / 2, 0);
    line.addColorStop(0, 'hsla(' + (hue + 32) + ', 90%, 57%, .06)');
    line.addColorStop(0.35, 'hsla(' + hue + ', 94%, 65%, ' + (0.27 + energy * 0.59) + ')');
    line.addColorStop(0.68, 'hsla(' + (hue - 27) + ', 90%, 64%, ' + (0.22 + energy * 0.67) + ')');
    line.addColorStop(1, 'hsla(' + hue + ', 90%, 57%, .09)');
    context.strokeStyle = line;
    context.lineWidth = 1.2 + ratio * 2 + energy * 6;
    context.beginPath();
    for (let step = 0; step <= 100; step++) {
      const span = step / 100;
      const phase = span * TAU * (1.2 + 1.7 * (1 - ratio)) + ratio * 4 - time * (0.65 + ratio);
      const y = center + amplitude * (Math.sin(phase) * 0.72 + Math.sin(phase * 1.71 + time * 0.4) * 0.28);
      context.lineTo((span - 0.5) * w, y);
    }
    context.stroke();
  }
}

function makeGalaxy() {
  const random = seededRandom();
  const stars = Array.from({ length: 1500 }, (_, index) => ({
    time: random() * TAU,
    radius: 0.035 + random() ** 1.7 * 0.94,
    scatter: (random() - 0.5) * 1.45,
    size: 0.45 + random() ** 4 * 2.3,
    arm: index % 4,
    band: index % frequencyCount,
    field: index < 140,
  }));
  return (context, w, h, spectrum, time, impulse) => {
    atmosphere(context, w, h, '#26154d', '#020513');
    context.globalCompositeOperation = 'lighter';
    const core = context.createRadialGradient(0, 0, 0, 0, 0, h * 0.27);
    core.addColorStop(0, 'rgba(255, 209, 187, ' + (0.63 + impulse * 0.25) + ')');
    core.addColorStop(0.23, '#b978c548');
    core.addColorStop(1, '#44217800');
    context.fillStyle = core;
    context.fillRect(-w / 2, -h / 2, w, h);
    const radius = Math.min(w * 0.48, h * 0.75);
    const tilt = -0.28 + Math.sin(time * 0.19) * 0.10;
    for (const star of stars) {
      const energy = spectrum[star.band];
      const orbit = star.radius * radius * (1 + energy * 0.24);
      const angle = star.arm * TAU / 4 + star.radius * 6.7 + star.scatter + time * (0.11 + 0.06 / (star.radius + 0.25));
      const x = Math.cos(angle) * orbit;
      const y = Math.sin(angle) * orbit * 0.52;
      const px = star.field ? Math.cos(star.time) * star.radius * w * 0.72 : x * Math.cos(tilt) - y * Math.sin(tilt);
      const py = star.field ? Math.sin(star.time) * star.radius * h * 0.82 : x * Math.sin(tilt) + y * Math.cos(tilt);
      const glow = 0.36 + Math.sin(time * 1.9 + star.time) * 0.18 + energy * 0.44;
      context.fillStyle = 'hsla(' + (star.arm * 37 + 198) + ', 92%, ' + (71 + energy * 23) + '%, ' + glow + ')';
      point(context, px, py, star.size * (1 + energy * 1.7));
    }
  };
}

function kaleidoscope(context, w, h, spectrum, time, impulse) {
  atmosphere(context, w, h, '#2d1038', '#0b051b');
  context.globalCompositeOperation = 'lighter';
  const size = Math.min(w * 0.59, h * 0.78);
  for (let layer = 23; layer >= 0; layer--) {
    const energy = spectrum[layer];
    const radius = size * (0.12 + layer / 30) * (1 + energy * 0.22 + impulse * 0.05);
    const hue = (layer * 13 + time * 21 + energy * 48) % 360;
    context.strokeStyle = 'hsla(' + hue + ', 91%, 61%, ' + (0.22 + energy * 0.68) + ')';
    context.lineWidth = 2.2 + energy * 4;
    context.beginPath();
    for (let step = 0; step <= 240; step++) {
      const angle = step / 240 * TAU;
      const form = radius * (0.68 + 0.23 * Math.cos(angle * 8 + time * 0.9 + layer * 0.2)
        + (0.08 + energy * 0.15) * Math.sin(angle * 16 - time + layer * 0.48));
      const turn = angle + time * (layer % 2 ? 0.063 : -0.06);
      context.lineTo(Math.cos(turn) * form, Math.sin(turn) * form);
    }
    context.closePath();
    context.stroke();
  }
}

export function createScenes(canvas, branches) {
  const context = canvas.getContext('2d', { alpha: false });
  const visuals = [
    null, cutPaper, makePrism(), tidalWaves, makeGalaxy(), kaleidoscope, ...createOpticalScenes(),
    createSpectralBloom(), createPrismaticVortex(), createStarTunnel(), createLedDrift(),
  ];
  let impulse = 0;
  let previousScene = 0;

  return function draw(scene, dt, response, time) {
    if (scene !== previousScene) {
      visuals[previousScene]?.clear?.();
      previousScene = scene;
      impulse = 0;
    }
    impulse = Math.max(response.attack, impulse * Math.exp(-dt * 5));
    if (scene === 0) {
      branches.draw(dt, response, time);
      return;
    }
    const scale = Math.max(0.3, Math.min(canvas.width / 1440, canvas.height / 900));
    context.save();
    context.translate(canvas.width / 2, canvas.height / 2);
    context.scale(scale, scale);
    visuals[scene](context, canvas.width / scale, canvas.height / scale, response.frequencies, time, impulse, dt, response);
    context.restore();
  };
}
