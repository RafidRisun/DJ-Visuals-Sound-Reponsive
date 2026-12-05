import { frequencyCount } from './audio.mjs';
import { createScatter } from './scatter.mjs';

const TAU = Math.PI * 2;
const saturate = value => Math.max(0, Math.min(1, value));

function glow(context, x, y, radius, colors) {
  const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
  for (const [position, color] of colors) gradient.addColorStop(position, color);
  return gradient;
}

function backdrop(context, w, h, edge, center) {
  context.fillStyle = glow(context, 0, 0, Math.hypot(w, h) / 2, [[0, center], [1, edge]]);
  context.fillRect(-w / 2, -h / 2, w, h);
}

function makeGrain(context) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 193;
  const texture = canvas.getContext('2d');
  const pixels = texture.createImageData(canvas.width, canvas.height);
  let state = 641;
  for (let i = 0; i < pixels.data.length; i += 4) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const value = state >>> 24;
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value < 128 ? 0 : 255;
    pixels.data[i + 3] = Math.abs(value - 128) * 0.29;
  }
  texture.putImageData(pixels, 0, 0);
  return context.createPattern(canvas, 'repeat');
}

function refractedBloom(context, w, h, spectrum, time, attack, motion) {
  backdrop(context, w, h, '#030617', '#150824');
  const scale = Math.min(w * 0.33, h * 0.57);

  for (let row = 0; row < 6; row++) {
    for (let axis = 0; axis < 4; axis++) {
      const band = row * 4 + axis;
      const energy = spectrum[band];
      const warm = axis % 2 === 1;
      const reach = scale * (1.18 - row * 0.136) * (1 + energy * 0.52 + attack * 0.14);
      const span = reach * (0.27 - row * 0.017 + energy * 0.21);
      const phase = time * (0.43 + row * 0.072) + row * 0.67 + axis * 0.36;
      const angle = axis * Math.PI / 2 + time * 0.085
        + Math.sin(phase) * (0.19 + motion * 0.39 + energy * 0.28);
      context.save();
      context.rotate(angle);
      context.translate(scale * (energy * 0.17 + attack * row * 0.043), Math.sin(phase) * motion * scale * 0.05);
      context.beginPath();
      context.moveTo(0, 0);
      context.bezierCurveTo(reach * 0.24, -span * 0.17, reach * 0.61, -span * 1.6, reach, -span * 0.38);
      context.bezierCurveTo(reach * 0.84, span * 0.29, reach * 0.20, span * 1.58, 0, 0);
      context.closePath();
      const gradient = context.createLinearGradient(reach * 0.12, span, reach * 0.67, -span);
      const colors = warm
        ? ['#260b4c', '#ff344f', '#ffb046', '#ffe6b2', '#ae5aff', '#172255']
        : ['#0e153d', '#324ee9', '#3aaefb', '#c5faff', '#e496ef', '#232061'];
      const stops = [0, 0.24, 0.43, 0.54 + energy * 0.11, 0.67 + energy * 0.09, 1];
      for (let i = 0; i < colors.length; i++) gradient.addColorStop(stops[i], colors[i]);
      context.fillStyle = gradient;
      context.globalAlpha = 0.88 + energy * 0.12;
      context.fill();
      context.strokeStyle = warm ? '#ffb98e4f' : '#a4e9ff53';
      context.lineWidth = 0.7 + energy * 1.5;
      context.stroke();
      context.restore();
    }
  }

  context.globalCompositeOperation = 'screen';
  const glint = scale * (0.075 + attack * 0.09);
  context.fillStyle = glow(context, 0, 0, glint, [[0, '#fff0cea0'], [0.35, '#ed678a60'], [1, '#a0384800']]);
  context.fillRect(-glint, -glint, glint * 2, glint * 2);
}

function chromaticSignal(context, w, h, spectrum, time, attack, motion) {
  backdrop(context, w, h, '#02040c', '#11162e');
  const width = Math.min(w * 0.84, h * 1.58);
  const step = width / 6.05;
  context.globalCompositeOperation = 'screen';

  for (let group = 0; group < 6; group++) {
    const x = step * (group - 2.5);
    const shape = 0.54 + Math.sin((group + 0.65) / 6 * Math.PI) * 0.46;
    for (let sheet = 0; sheet < 4; sheet++) {
      const band = group * 4 + sheet;
      const energy = spectrum[band];
      const height = h * 0.24 * shape * (0.72 + 0.12 * sheet + energy * 0.68 + attack * 0.12);
      const breadth = step * (0.56 - sheet * 0.087 + energy * 0.33);
      const phase = time * 0.9 + band * 0.53;
      const shift = (sheet - 1.5) * 9 + Math.sin(phase) * (9 + (motion + energy) * step * 0.27);
      const center = x + shift;
      context.save();
      context.translate(center, Math.cos(phase * 0.69) * h * (0.004 + motion * 0.011 + energy * 0.012));
      context.rotate(Math.sin(phase * 0.82) * (0.015 + motion * 0.032 + attack * 0.018));
      context.translate(-center, 0);
      const core = ['5, 35, 241', '139, 42, 244', '246, 44, 107', '250, 154, 31'][sheet];
      const gradient = context.createLinearGradient(center - breadth, 0, center + breadth, 0);
      gradient.addColorStop(0, 'rgba(' + core + ', 0)');
      gradient.addColorStop(0.31, 'rgba(' + core + ', ' + (0.12 + energy * 0.39) + ')');
      gradient.addColorStop(0.56, 'rgba(' + core + ', ' + (0.68 + energy * 0.29) + ')');
      gradient.addColorStop(0.78, sheet === 3 ? '#ffd791b8' : '#6ddaff61');
      gradient.addColorStop(1, 'rgba(' + core + ', 0)');
      context.fillStyle = gradient;
      context.beginPath();
      context.moveTo(center - breadth, 0);
      context.bezierCurveTo(center - breadth * 0.38, -height * 0.17, center - breadth * 0.18, -height * 1.35, center + breadth * 0.42, -height * 0.62);
      context.quadraticCurveTo(center + breadth * 0.77, -height * 0.14, center + breadth, 0);
      context.quadraticCurveTo(center + breadth * 0.77, height * 0.14, center + breadth * 0.42, height * 0.62);
      context.bezierCurveTo(center - breadth * 0.18, height * 1.35, center - breadth * 0.38, height * 0.17, center - breadth, 0);
      context.fill();
      context.restore();
    }
  }

  const line = context.createLinearGradient(-width * 0.58, 0, width * 0.58, 0);
  line.addColorStop(0, '#fa55b200');
  line.addColorStop(0.5, '#ffd0e9db');
  line.addColorStop(1, '#4acffb00');
  context.fillStyle = line;
  context.fillRect(-width * 0.58, -1, width * 1.16, 2 + attack * 2);
}

function stageSun(context, w, h, spectrum, time, attack, motion, treble) {
  backdrop(context, w, h, '#080504', '#230a06');
  const radius = Math.min(w * 0.42, h * 0.40);
  const strip = radius * 2 / frequencyCount;
  const centerY = -h * 0.013;
  context.fillStyle = glow(context, 0, centerY, radius * 1.45, [
    [0, '#3e0b00'], [0.67, '#682109b8'], [0.83, '#71270b35'], [1, '#2d0a0000'],
  ]);
  context.fillRect(-w / 2, -h / 2, w, h);

  for (let band = 0; band < frequencyCount; band++) {
    const energy = spectrum[band];
    const x = -radius + band * strip;
    const phase = time * 0.94 + band * 0.53;
    const y = centerY + Math.sin(phase) * radius * treble * (0.21 + energy * 0.19 + attack * 0.11);
    const gap = strip * (0.08 + treble * (0.04 + energy * 0.14));
    context.save();
    context.translate(treble * ((x + strip * 0.5) * 0.22
      + Math.cos(phase * 0.55) * strip * energy * 0.63), 0);
    context.beginPath();
    context.rect(x + gap / 2, -h * 0.5, strip - gap, h);
    context.clip();
    const core = 123 + Math.round(energy * 77);
    context.fillStyle = glow(context, -radius * 0.16, y + radius * 0.15, radius * 1.14, [
      [0, '#ffe3a6'],
      [0.48, 'rgb(255, ' + core + ', 32)'],
      [0.8, '#fa4b0c'],
      [0.95, '#a61909'],
      [1, '#560c05'],
    ]);
    context.globalAlpha = 0.81 + energy * 0.19;
    context.beginPath();
    context.arc(0, y, radius, 0, TAU);
    context.fill();
    context.globalAlpha = 1;
    const glare = context.createLinearGradient(x, 0, x + strip, 0);
    glare.addColorStop(0, '#11000880');
    glare.addColorStop(0.31, '#ff5b1c00');
    glare.addColorStop(0.83, 'rgba(255, 214, 121, ' + (0.08 + energy * 0.38) + ')');
    glare.addColorStop(1, '#5c0d0600');
    context.fillStyle = glare;
    context.fill();
    context.restore();
  }
}

function ellipseField(x, y, ellipse) {
  const dx = x - ellipse.x;
  const dy = y - ellipse.y;
  const u = (dx * ellipse.cos + dy * ellipse.sin) / ellipse.length;
  const v = (dy * ellipse.cos - dx * ellipse.sin) / ellipse.width;
  return 1 - u * u - v * v;
}

function flowerEllipse(x, y, angle, length, width) {
  return { x, y, cos: Math.cos(angle), sin: Math.sin(angle), length, width };
}

function pixelFlower(context, w, h, spectrum, time, attack, motion) {
  backdrop(context, w, h, '#070710', '#160f23');
  const unit = Math.min(w * 0.43, h * 0.70);
  const cell = unit / 53;
  const petals = Array.from({ length: 7 }, (_, index) => {
    const phase = time * 0.73 + index * 0.75;
    const angle = -3.06 + index * 0.49 + Math.sin(phase) * (0.14 + motion * 0.39);
    const energies = [spectrum[index], spectrum[index + 8], spectrum[index + 16]];
    const radius = 0.28 + energies[0] * 0.21 + attack * 0.16 + Math.cos(phase) * motion * 0.14;
    return flowerEllipse(Math.cos(angle) * radius, -0.02 + Math.sin(angle) * radius, angle,
      0.28 + energies[1] * 0.17, 0.085 + (index % 2) * 0.035 + energies[2] * 0.075);
  });
  const leaves = [
    flowerEllipse(-0.23, 0.39, 0.47, 0.25 + spectrum[7] * 0.12, 0.055 + spectrum[15] * 0.058),
    flowerEllipse(0.25, 0.28, -0.4, 0.28 + spectrum[15] * 0.13, 0.066 + spectrum[23] * 0.062),
  ];
  const ink = ['#1e1932', '#593ea1', '#3443e5', '#f04336', '#ff9951', '#ffcb7b', '#fff0c9'];
  const limitX = Math.min(Math.floor(w / cell / 2), 48);
  const limitY = Math.min(Math.floor(h / cell / 2), 43);
  for (let row = -limitY; row <= limitY; row++) {
    const y = row / 53;
    for (let col = -limitX; col <= limitX; col++) {
      const x = col / 53 - Math.sin(y * 5 + time * 0.65) * (0.018 + motion * 0.14);
      const hash = ((Math.imul(row + 45, 73856093) ^ Math.imul(col + 51, 19349663)) >>> 0) % 983 / 983;
      const band = ((col + 48) + (row + 43) * 5) % frequencyCount;
      const energy = spectrum[band];
      let form = Math.max(ellipseField(x, y, leaves[0]), ellipseField(x, y, leaves[1]));
      for (const petal of petals) form = Math.max(form, ellipseField(x, y, petal));
      if (y > -0.08) {
        const position = Math.sin(y * 5 + time * 0.3) * 0.044;
        const stem = 1 - Math.abs(x - position) / (0.025 + spectrum[7] * 0.016);
        form = Math.max(form, stem * Math.min(1, (y + 0.15) * 9));
      }
      const flicker = Math.sin(x * 25 + y * 15 - time * 1.15) * 0.105;
      const shade = form + (hash - 0.51) * 0.41 + energy * 0.28 + flicker;
      if (shade <= -0.36) continue;
      const color = ink[Math.round(saturate((shade + 0.40) / 0.95) * (ink.length - 1))];
      const size = cell * (0.29 + saturate((shade + 0.33) * 1.33) * 0.62);
      const px = col * cell - size / 2;
      const py = row * cell - size / 2;
      if (shade < 0.5 && hash < 0.62) {
        context.strokeStyle = color;
        context.lineWidth = cell * 0.105;
        context.strokeRect(px, py, size, size);
      } else {
        context.fillStyle = color;
        context.fillRect(px, py, size, size);
      }
    }
  }
}

const fragmentColors = [
  ['#fac263', '#ff78bb', '#7878ff', '#9bf5ff'],
  ['#ff9d4d', '#ff4fa8', '#a678ff', '#70dbff'],
  ['#ffe4a6', '#ffba55', '#ff7633', '#fb4420'],
  ['#fff0c9', '#ffae4f', '#ff4a38', '#6462f5'],
];

const emitters = [
  (band, random) => {
    const angle = (band % 4) * Math.PI / 2 + (random() - 0.5) * 0.66;
    const distance = 0.07 + random() * 0.23;
    return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, angle };
  },
  (band, random) => {
    const x = (Math.floor(band / 4) - 2.5) * 0.112;
    const side = random() > 0.5 ? 1 : -1;
    return { x, y: side * (0.035 + random() * 0.15), angle: side * Math.PI / 2 - x * 2 };
  },
  (band, random) => {
    const x = (band / (frequencyCount - 1) - 0.5) * 0.49;
    const y = (random() - 0.5) * 0.47;
    return { x, y, angle: Math.atan2(y * 0.86, x) };
  },
  (band, random) => {
    const angle = -Math.PI + (band % 8) / 7 * Math.PI + (random() - 0.5) * 0.64;
    const radius = 0.13 + random() * 0.23;
    const y = band % 8 === 7 ? radius * 0.54 : Math.sin(angle) * radius;
    return { x: Math.cos(angle) * radius * 0.64, y, angle: Math.atan2(y, Math.cos(angle) * radius) };
  },
];

function trebleDisplacement(spectrum, trebleBands) {
  let low = 0;
  let high = 0;
  for (let band = 0; band < frequencyCount; band++) {
    if (band < 19) low = Math.max(low, spectrum[band]);
    else high = Math.max(high, spectrum[band]);
  }
  const strength = saturate((high - low * 0.32 - 0.15) / 0.62);
  for (let band = 19; band < frequencyCount; band++) trebleBands[band] = spectrum[band] * strength;
  return strength;
}

function drawFragments(context, w, h, particles, style) {
  const colors = fragmentColors[style];
  const unit = Math.min(w, h);
  context.globalCompositeOperation = style === 3 ? 'source-over' : 'screen';
  for (const particle of particles) {
    const { band, age, life } = particle;
    const opacity = Math.min(1, age * 36 + 0.35) * (1 - age / life) ** 1.35;
    const size = particle.size * unit;
    const offsetX = particle.x * w;
    const offsetY = particle.y * h;
    if (Math.abs(offsetX) > w / 2 + size * 4 || Math.abs(offsetY) > h / 2 + size * 4) continue;
    const x = style === 3 ? Math.round(offsetX / size) * size : offsetX;
    const y = style === 3 ? Math.round(offsetY / size) * size : offsetY;
    const color = colors[Math.floor(band / 6)];
    context.fillStyle = context.strokeStyle = color;
    context.globalAlpha = opacity * 0.85;

    if (style === 3) {
      if (band % 3 === 0) {
        context.lineWidth = Math.max(0.8, size * 0.16);
        context.strokeRect(x, y, size, size);
      } else {
        context.fillRect(x, y, size, size);
      }
      continue;
    }

    context.lineWidth = Math.max(0.8, size * (style === 2 ? 0.32 : 0.19));
    const trail = style === 1 ? 0.082 : 0.058;
    context.beginPath();
    context.moveTo(x - particle.vx * w * trail, y - particle.vy * h * trail);
    context.lineTo(x, y);
    context.globalAlpha = opacity * (style === 1 ? 0.51 : 0.32);
    context.stroke();
    context.globalAlpha = opacity * 0.83;
    context.save();
    context.translate(x, y);
    context.rotate(particle.angle);
    context.beginPath();
    if (style === 0) {
      context.moveTo(-size * 1.7, 0);
      context.quadraticCurveTo(-size * 0.1, -size * 0.86, size * 1.15, 0);
      context.quadraticCurveTo(size * 0.14, size * 0.62, -size * 1.7, 0);
      context.fill();
    } else if (style === 1) {
      context.ellipse(0, 0, size * 1.25, size * 0.25, 0, 0, TAU);
      context.fill();
    } else {
      context.fillRect(-size * 0.8, -size * 0.21, size * 1.65, size * 0.42);
    }
    context.restore();
  }
  context.globalAlpha = 1;
}

export function createOpticalScenes() {
  let grain;
  return [refractedBloom, chromaticSignal, stageSun, pixelFlower].map((render, style) => {
    const scatter = createScatter(emitters[style]);
    const trebleBands = style === 2 ? new Float32Array(frequencyCount) : null;
    let phase = 0;
    let motion = 0;

    function draw(context, w, h, spectrum, time, impulse, dt, response) {
      const activity = 1 - Math.exp(-response.level * 3.7);
      motion += (activity - motion) * (1 - Math.exp(-dt * (activity > motion ? 12 : 3.5)));
      phase += dt * (0.72 + motion * 2.55 + impulse * 0.73);
      const treble = trebleBands ? trebleDisplacement(spectrum, trebleBands) : 0;
      render(context, w, h, spectrum, phase, impulse, motion, treble);
      const fragments = scatter.step(dt, trebleBands ?? spectrum, trebleBands ? response.attack * treble : response.attack);
      drawFragments(context, w, h, fragments, style);
      if (style === 3) return;
      grain ??= makeGrain(context);
      context.globalCompositeOperation = 'soft-light';
      context.globalAlpha = 0.7;
      context.fillStyle = grain;
      context.fillRect(-w / 2, -h / 2, w, h);
    }

    draw.clear = () => {
      scatter.clear();
      motion = 0;
    };
    return draw;
  });
}
