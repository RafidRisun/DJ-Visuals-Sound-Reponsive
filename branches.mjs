import { frequencyCount } from './audio.mjs';

const TAU = Math.PI * 2;
const colors = ['149, 227, 89', '167, 246, 130', '216, 255, 172'];
const rootCount = 13;

function growBranches() {
  let seed = 849631;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const branches = [];

  function grow(start, angle, length, depth, root, distance) {
    const bend = (random() - 0.5) * 1.12;
    const points = [start];
    let x = start.x;
    let y = start.y;
    for (let i = 1; i <= 8; i++) {
      const heading = angle + bend * Math.sin(i / 8 * Math.PI / 2);
      x += Math.cos(heading) * length / 8;
      y += Math.sin(heading) * length / 8;
      points.push({ x, y });
    }
    const tip = points[8];
    const heading = angle + bend;
    const glow = random();
    const band = (root * 5 + depth * 3 + Math.floor(glow * 6)) % frequencyCount;
    branches.push({ points, tip, depth, root, distance, length, glow, band });
    if (depth === 5) return;

    const turn = 0.31 + random() * 0.36;
    const side = random() < 0.5 ? -1 : 1;
    grow(tip, heading + side * turn * 0.55, length * (0.56 + random() * 0.19),
      depth + 1, root, distance + length);
    grow(tip, heading - side * turn, length * (0.44 + random() * 0.20),
      depth + 1, root, distance + length);

    if (depth < 3) {
      const join = 4 + Math.floor(random() * 3);
      grow(points[join], angle + side * (0.47 + random() * 0.54), length * (0.4 + random() * 0.26),
        depth + 1, root, distance + length * join / 8);
    }
  }

  for (let root = 0; root < rootCount; root++) {
    const angle = -Math.PI + 0.18 + (Math.PI - 0.36) * root / (rootCount - 1);
    const length = 0.21 + 0.045 * random() + 0.034 * Math.abs(Math.sin(angle));
    grow({ x: 0, y: 0 }, angle + (random() - 0.5) * 0.14, length, 0, root, 0);
  }
  return branches;
}

export function createProjection(canvas) {
  const context = canvas.getContext('2d', { alpha: false });
  const backdrop = document.createElement('canvas');
  const background = backdrop.getContext('2d', { alpha: false });
  const branches = growBranches();
  const pulses = [];
  let scale = 1;
  let accent = 0;

  function trace(context, points) {
    context.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) context.lineTo(points[i].x, points[i].y);
  }

  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    const density = Math.min(window.devicePixelRatio, 1.5, 2560 / width, 1440 / height);
    backdrop.width = canvas.width = Math.max(1, Math.round(width * density));
    backdrop.height = canvas.height = Math.max(1, Math.round(height * density));
    const x = canvas.width * 0.5;
    const y = canvas.height * 0.77;
    scale = Math.max(0.45, Math.min(canvas.width / 1500, canvas.height / 880));
    const atmosphere = background.createRadialGradient(x, y, 0, x, y, canvas.width * 0.62);
    atmosphere.addColorStop(0, '#172212');
    atmosphere.addColorStop(0.36, '#0c130d');
    atmosphere.addColorStop(1, '#030604');
    background.fillStyle = atmosphere;
    background.fillRect(0, 0, canvas.width, canvas.height);
    background.lineCap = context.lineCap = 'round';
    background.lineJoin = context.lineJoin = 'round';

    for (const branch of branches) {
      branch.screen = branch.points.map(point => ({
        x: x + point.x * canvas.width * 1.03,
        y: y + point.y * canvas.height * 1.30,
      }));
      branch.screenTip = branch.screen[8];
    }

    for (let depth = 0; depth <= 5; depth++) {
      background.beginPath();
      for (const branch of branches) {
        if (branch.depth === depth) trace(background, branch.screen);
      }
      background.strokeStyle = depth < 2 ? '#9cde6320' : '#77aa5110';
      background.lineWidth = Math.max(2, 9 - depth) * scale;
      background.stroke();
      background.strokeStyle = depth < 2 ? '#b4f18468' : '#9fd48242';
      background.lineWidth = Math.max(0.55, 1.65 - depth * 0.22) * scale;
      background.stroke();
    }
  }

  function ignite({ attack, bands }) {
    const strongest = bands.indexOf(Math.max(...bands));
    const count = Math.max(1, Math.min(rootCount, Math.round(attack * 10 - 1)));
    const first = (Math.floor(Math.random() * rootCount) + accent) % rootCount;
    accent = first + 3;
    for (let i = 0; i < count; i++) {
      pulses.push({
        age: -Math.random() * i * 0.026,
        root: (first + i * 5) % rootCount,
        band: i > 0 && bands[i % bands.length] > 0.16 ? i % bands.length : strongest,
        strength: attack,
      });
    }
    if (pulses.length > 60) pulses.splice(0, pulses.length - 60);
  }

  function draw(dt, response, time) {
    if (response.attack > 0) ignite(response);
    for (let i = pulses.length - 1; i >= 0; i--) {
      pulses[i].age += dt;
      if (pulses[i].age > 1.9) pulses.splice(i, 1);
    }
    context.drawImage(backdrop, 0, 0);
    context.globalCompositeOperation = 'lighter';

    for (const branch of branches) {
      const { root, length, distance, depth, screen, screenTip, glow, band } = branch;
      const energy = response.frequencies[band];
      const breath = (1 + Math.sin(time * 1.08 + glow * TAU + root)) * 0.5;
      if (energy > 0.18) {
        context.beginPath();
        trace(context, screen);
        context.strokeStyle = 'rgba(' + colors[Math.floor(band / 8)] + ', ' + energy * 0.26 + ')';
        context.lineWidth = (depth < 2 ? 2.5 : 0.85) * scale;
        context.stroke();
      }
      if (depth === 5 && glow > 0.38) {
        context.fillStyle = 'rgba(176, 240, 106, ' + (0.15 + breath * 0.28 + energy * 0.42) + ')';
        context.beginPath();
        context.arc(screenTip.x, screenTip.y, (0.65 + glow * 0.9 + energy * 1.4) * scale, 0, TAU);
        context.fill();
      }

      for (const pulse of pulses) {
        if (pulse.root !== root || pulse.age < 0) continue;
        const speed = [0.49, 0.57, 0.70][pulse.band];
        const head = pulse.age * speed;
        const trail = (0.10 + pulse.strength * 0.08) * (pulse.band === 0 ? 1.35 : 1);
        if (head < distance || head - trail > distance + length) continue;
        const from = Math.max(0, Math.floor((head - trail - distance) / length * 8));
        const to = Math.min(8, Math.ceil((head - distance) / length * 8));
        const detail = pulse.band === 0 && depth > 2 ? 0.62 : 1;
        const light = (0.39 + pulse.strength * 0.57) * (0.73 + response.level * 0.27) * detail;
        const color = colors[pulse.band];
        context.beginPath();
        context.moveTo(screen[from].x, screen[from].y);
        for (let i = from + 1; i <= to; i++) context.lineTo(screen[i].x, screen[i].y);
        context.strokeStyle = 'rgba(' + color + ', ' + light * 0.11 + ')';
        context.lineWidth = (depth < 2 ? 13 : 6) * scale;
        context.stroke();
        context.strokeStyle = 'rgba(' + color + ', ' + light * 0.25 + ')';
        context.lineWidth = (depth < 2 ? 5 : 2.8) * scale;
        context.stroke();
        context.strokeStyle = 'rgba(232, 255, 196, ' + light * 0.85 + ')';
        context.lineWidth = (depth < 2 ? 2.1 : 0.9) * scale;
        context.stroke();

        if (depth === 5 && head >= distance + length) {
          const fade = light * Math.max(0, 1 - (head - distance - length) / trail);
          context.beginPath();
          context.arc(screenTip.x, screenTip.y, (2 + 2.8 * fade) * scale, 0, TAU);
          context.fillStyle = 'rgba(' + color + ', ' + fade * 0.26 + ')';
          context.fill();
          context.beginPath();
          context.arc(screenTip.x, screenTip.y, (0.8 + 1.6 * fade) * scale, 0, TAU);
          context.fillStyle = 'rgba(240, 255, 200, ' + fade + ')';
          context.fill();
        }
      }
    }
    context.globalCompositeOperation = 'source-over';
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, clear: () => { pulses.length = 0; } };
}
