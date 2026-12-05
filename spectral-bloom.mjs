import { frequencyCenters, frequencyCount } from './audio.mjs';

const TAU = Math.PI * 2;
const columns = 4;
const rows = frequencyCount / columns;

// Each blossom receives one row of four adjacent bands.
const flowers = [
  [0.09, 0.375, 0.48, -0.40],
  [-0.44, 0.19, 0.58, -0.56],
  [0.39, 0.23, 0.68, 0.43],
  [-0.07, -0.025, 0.80, 0.12],
  [0.30, -0.32, 0.56, -0.22],
  [-0.29, -0.42, 0.47, 0.57],
];

function drawSilhouette(context, size) {
  const color = context.createRadialGradient(0, 0, size * 0.06, 0, 0, size * 0.49);
  color.addColorStop(0, '#943b61');
  color.addColorStop(0.34, '#ffd6e9');
  color.addColorStop(0.72, '#9e7aab');
  color.addColorStop(1, '#ae94ca22');
  context.fillStyle = color;
  for (let petal = 0; petal < 5; petal++) {
    context.rotate(TAU / 5);
    context.beginPath();
    context.ellipse(0, -size * 0.23, size * 0.18, size * 0.26, 0.18, 0, TAU);
    context.fill();
  }
}

function drawFlowers(context, image, unit, spectrum, time, impulse, level) {
  context.globalCompositeOperation = 'screen';
  for (let row = 0; row < flowers.length; row++) {
    const [x, y, weight, angle] = flowers[row];
    const band = row * columns;
    const open = Math.max(spectrum[band], spectrum[band + 1], spectrum[band + 2], spectrum[band + 3]);
    const spread = spectrum[band + 1] * 0.50 + spectrum[band + 2] * 0.50;
    const inhale = 0.5 + 0.5 * Math.sin(time * 0.75 + row * 1.3);
    const size = unit * weight * (0.44 + open * 0.70 + spread * 0.12 + level * 0.21 + inhale * 0.05);
    const lift = 1 + open * 0.12;
    context.save();
    context.translate(unit * x * lift, unit * (y * lift + Math.sin(time * 0.8 + row) * 0.018));
    context.rotate(angle + (spectrum[band] - spectrum[band + 3]) * 0.43 + inhale * 0.09);
    context.scale(1 + spread * 0.22, 1 - spectrum[band + 3] * 0.16);
    context.globalAlpha = Math.min(1, 0.25 + open * 0.58 + level * 0.33 + impulse * 0.12);
    if (image.complete && image.naturalWidth > 0) {
      context.drawImage(image, -size / 2, -size / 2, size, size);
    } else {
      drawSilhouette(context, size);
    }
    context.restore();
  }
  context.globalCompositeOperation = 'source-over';
}

function cellPosition(band, step) {
  return {
    x: (band % columns - columns / 2) * step,
    y: (rows / 2 - 1 - Math.floor(band / columns)) * step,
  };
}

function drawGrain(context, unit, spectrum, time) {
  context.globalCompositeOperation = 'screen';
  const step = unit * 0.245;
  for (let band = 0; band < frequencyCount; band++) {
    const energy = spectrum[band];
    const { x, y } = cellPosition(band, step);
    const count = 7 + Math.round(energy * 49);
    context.fillStyle = band < 8 ? '#f59bb8' : band < 16 ? '#d1b9f5' : '#e3deff';
    for (let index = 0; index < count; index++) {
      const seed = (band + 1) * 17 + index * 13.73;
      const fraction = (Math.sin(seed * 21.17) * 0.5 + 0.5);
      const angle = seed + time * (0.16 + fraction * 0.12);
      const radius = step * (0.10 + fraction * (0.45 + energy * 0.68));
      const px = x + step * 0.5 + Math.cos(angle) * radius;
      const py = y + step * 0.5 + Math.sin(angle) * radius;
      const flicker = 0.55 + Math.sin(time * (0.75 + fraction) + seed) * 0.45;
      context.globalAlpha = (0.05 + energy * 0.55) * flicker;
      const width = 0.8 + fraction * 1.2 + energy * 0.7;
      context.fillRect(px, py, width, width);
    }
  }
  context.globalAlpha = 1;
  context.globalCompositeOperation = 'source-over';
}

function drawFrequencyGrid(context, unit, spectrum) {
  const step = unit * 0.245;
  const active = [];
  for (let band = 0; band < frequencyCount; band++) {
    const energy = spectrum[band];
    const { x, y } = cellPosition(band, step);
    const visible = energy > 0.14;
    const alpha = 0.10 + energy * 0.68;
    context.strokeStyle = 'rgba(228, 216, 244, ' + alpha + ')';
    context.lineWidth = 0.82 + energy * 1.2;
    context.strokeRect(x, y, step, step);
    if (!visible) continue;

    context.fillStyle = 'rgba(220, 180, 239, ' + energy * 0.09 + ')';
    context.fillRect(x, y, step, step);
    const anchorX = x + step * (0.26 + energy * 0.47);
    const anchorY = y + step * (0.80 - energy * 0.55);
    const mark = 1.5 + energy * 2;
    context.fillStyle = '#f8e6ff';
    context.fillRect(anchorX - mark / 2, anchorY - mark / 2, mark, mark);
    const label = Math.round(frequencyCenters[band]) + ' Hz';
    const textSize = Math.max(12, step * 0.13);
    const labelX = x + step * 0.1;
    const labelY = y + step * 0.86;
    context.font = textSize + 'px "Cascadia Mono", Consolas, monospace';
    context.fillStyle = '#130d1ab0';
    context.fillRect(labelX - 3, labelY - textSize, context.measureText(label).width + 6, textSize + 4);
    context.fillStyle = '#f8eaff';
    context.fillText(label, labelX, labelY);
    active.push([anchorX, anchorY]);
  }

  if (active.length < 2) return;
  context.strokeStyle = '#e0c6f094';
  context.lineWidth = 0.72;
  context.setLineDash([1.6, 3.9]);
  context.beginPath();
  context.moveTo(...active[0]);
  for (const anchor of active.slice(1)) context.lineTo(...anchor);
  context.stroke();
  context.setLineDash([]);
}

export function createSpectralBloom() {
  const image = new Image();
  image.src = '/spectral-blossom.png';
  return (context, w, h, spectrum, time, impulse, dt, response) => {
    const unit = Math.min(w * 0.66, h * 0.56);
    const halo = context.createRadialGradient(0, 0, 0, 0, 0, unit * 1.14);
    halo.addColorStop(0, '#271021');
    halo.addColorStop(0.58, '#100916');
    halo.addColorStop(1, '#040305');
    context.fillStyle = halo;
    context.fillRect(-w / 2, -h / 2, w, h);
    drawFlowers(context, image, unit, spectrum, time, impulse, response.level);
    drawGrain(context, unit, spectrum, time);
    drawFrequencyGrid(context, unit, spectrum);
  };
}
