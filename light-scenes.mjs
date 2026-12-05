import { frequencyCount } from './audio.mjs';

const TAU = Math.PI * 2;
const clamp = value => Math.min(1, Math.max(0, value));

function noise(index) {
  const value = Math.sin(index * 81.371 + 31.793) * 43758.5453;
  return value - Math.floor(value);
}

export function createStarTunnel() {
  const stars = Array.from({ length: 1050 }, (_, index) => {
    const angle = noise(index * 5) * TAU;
    const radius = 0.045 + noise(index * 5 + 1) ** 0.68 * 1.28;
    return {
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      depth: 0.2 + noise(index * 5 + 2) * 3.8,
      brightness: noise(index * 5 + 3),
      size: 0.47 + noise(index * 5 + 4) ** 4 * 2.8,
      band: index % frequencyCount,
    };
  });
  const beams = Array.from({ length: 18 }, (_, index) => ({
    band: Math.floor(index * frequencyCount / 18),
    angle: index / 18 * TAU + noise(index + 400) * 0.34,
    spread: 0.025 + noise(index + 500) * 0.13,
  }));
  const tones = ['#6560f8', '#8f63ff', '#5137c4', '#ac72ff', '#60a4ff', '#c169e9'];
  let phase = 0;
  let travel = 0.38;

  return (context, w, h, spectrum, time, impulse, dt, response) => {
    const speed = 0.36 + response.level * 1.34 + impulse * 1.03;
    travel += (speed - travel) * (1 - Math.exp(-dt * 5));
    phase += dt * (0.18 + travel * 0.47);
    const centerX = Math.sin(phase * 0.57) * w * 0.13;
    const centerY = Math.cos(phase * 0.64) * h * 0.08;
    const radius = Math.hypot(w, h) * 0.70;
    const haze = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
    haze.addColorStop(0, '#2a216d');
    haze.addColorStop(0.17, '#22124c');
    haze.addColorStop(0.5, '#10091f');
    haze.addColorStop(1, '#040309');
    context.fillStyle = haze;
    context.fillRect(-w / 2, -h / 2, w, h);
    context.globalCompositeOperation = 'screen';

    context.save();
    context.translate(centerX, centerY);
    for (const beam of beams) {
      const energy = spectrum[beam.band];
      const angle = beam.angle + Math.sin(phase * 0.45 + beam.angle) * 0.29;
      const spread = beam.spread * (1 + energy * 1.8);
      context.save();
      context.rotate(angle);
      const color = tones[Math.floor(beam.band / 4)];
      const width = radius * spread * 0.58;
      const gradient = context.createLinearGradient(0, -width, 0, width);
      gradient.addColorStop(0, color + '00');
      gradient.addColorStop(0.29, color + '17');
      gradient.addColorStop(0.49, color + '66');
      gradient.addColorStop(0.73, color + '1b');
      gradient.addColorStop(1, color + '00');
      context.globalAlpha = 0.36 + energy * 0.57;
      context.fillStyle = gradient;
      context.beginPath();
      context.moveTo(0, 0);
      context.quadraticCurveTo(radius * 0.43, -radius * spread * 0.31, radius, -radius * spread);
      context.quadraticCurveTo(radius * 0.79, 0, radius, radius * spread);
      context.quadraticCurveTo(radius * 0.16, radius * spread * 0.26, 0, 0);
      context.fill();
      context.restore();
    }
    context.restore();

    const scale = Math.min(w, h) * 0.52;
    const twist = phase * 0.28;
    const cos = Math.cos(twist);
    const sin = Math.sin(twist);
    for (const star of stars) {
      const energy = spectrum[star.band];
      const velocity = travel * (0.68 + energy * 0.52);
      star.depth -= velocity * dt;
      if (star.depth <= 0.14) star.depth += 3.86;
      const px = (star.x * cos - star.y * sin) * scale;
      const py = (star.x * sin + star.y * cos) * scale;
      const x = centerX + px / star.depth;
      const y = centerY + py / star.depth;
      if (Math.abs(x) > w * 0.56 || Math.abs(y) > h * 0.59) continue;
      const brightness = clamp((0.22 + star.brightness * 0.60 + energy * 0.57) / Math.sqrt(star.depth));
      const size = Math.min(5.7, star.size / Math.sqrt(star.depth) * (1 + energy * 0.77));
      const past = star.depth + velocity * (0.09 + energy * 0.12 + impulse * 0.09);
      context.strokeStyle = tones[Math.floor(star.band / 4)];
      context.globalAlpha = brightness * 0.74;
      context.lineWidth = Math.max(0.7, size * 0.55);
      context.beginPath();
      context.moveTo(centerX + px / past, centerY + py / past);
      context.lineTo(x, y);
      context.stroke();
      context.globalAlpha = brightness;
      context.fillStyle = '#c9ddff';
      context.beginPath();
      context.arc(x, y, Math.max(0.62, size * 0.56), 0, TAU);
      context.fill();
      if (size < 2.7 || brightness < 0.47) continue;
      const sparkle = context.createRadialGradient(x, y, 0, x, y, size * 3.7);
      sparkle.addColorStop(0, '#b9c4ff9e');
      sparkle.addColorStop(0.26, '#748dff59');
      sparkle.addColorStop(1, '#7145ef00');
      context.fillStyle = sparkle;
      context.fillRect(x - size * 4, y - size * 4, size * 8, size * 8);
      context.strokeStyle = '#ccd4ff';
      context.lineWidth = 0.8;
      context.beginPath();
      context.moveTo(x - size * 2.5, y);
      context.lineTo(x + size * 2.5, y);
      context.moveTo(x, y - size * 2.2);
      context.lineTo(x, y + size * 2.2);
      context.stroke();
    }
    context.globalAlpha = 1;
  };
}

const ledColors = [
  '#0a1034', '#142268', '#1e37be', '#3155f3', '#3d86ff', '#97c8ff', '#edf4ff', '#f685d9',
];

export function createLedDrift() {
  let phase = 0;
  let speed = 0.45;

  return (context, w, h, spectrum, time, impulse, dt, response) => {
    speed += (0.45 + response.level * 1.58 + impulse * 0.82 - speed) * (1 - Math.exp(-dt * 6));
    phase += dt * speed;
    context.fillStyle = '#02030b';
    context.fillRect(-w / 2, -h / 2, w, h);
    const spacing = Math.max(Math.min(w, h) / 76, Math.max(w, h) / 150);
    const across = Math.ceil(w / spacing);
    const down = Math.ceil(h / spacing);
    const dots = ledColors.map(() => new Path2D());

    for (let row = 0; row <= down; row++) {
      const y = (row - down / 2) * spacing;
      const drift = Math.sin(row * 0.16 + phase * 0.68);
      for (let col = 0; col <= across; col++) {
        const x = (col - across / 2) * spacing;
        const band = (Math.floor(col / 5) + Math.floor(row / 4) * 3) % frequencyCount;
        const energy = spectrum[band];
        const strip = Math.sin(row * 0.31 - col * 0.095 + phase * 1.1 + drift * 0.86);
        const crossing = Math.sin(row * 0.14 + col * 0.23 - phase * 0.68 + strip * 1.13);
        const wave = Math.sin(row * 0.26 - col * 0.142 - phase * 1.48 + crossing) * 0.16;
        const sparkle = noise(row * 317 + col * 13);
        const signal = clamp((strip * 0.46 + crossing * 0.26 + wave + 0.28 + energy * 0.48)
          * (0.83 + sparkle * 0.24));
        const hot = signal > 0.73 && sparkle > 0.72;
        const grade = hot ? (sparkle > 0.953 ? 7 : 6) : Math.floor(Math.min(5, signal * 6.1));
        const radius = spacing * (0.22 + signal * 0.17 + energy * 0.035);
        dots[grade].moveTo(x + radius, y);
        dots[grade].arc(x, y, radius, 0, TAU);
      }
    }

    for (let grade = 0; grade < ledColors.length; grade++) {
      context.fillStyle = ledColors[grade];
      if (grade > 3) {
        context.shadowColor = ledColors[grade];
        context.shadowBlur = spacing * (grade > 5 ? 0.97 : 0.48);
      }
      context.fill(dots[grade]);
    }
  };
}
