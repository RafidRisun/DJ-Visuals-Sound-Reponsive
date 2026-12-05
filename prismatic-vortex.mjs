import { frequencyCount } from './audio.mjs';

const TAU = Math.PI * 2;
const colors = ['#fd262b', '#ffa82d', '#d3ff65', '#35ffd2', '#2f72ff', '#cb42ff'];

export function createPrismaticVortex() {
  let phase = 0;
  let drive = 0;

  return (context, w, h, spectrum, time, impulse, dt, response) => {
    const push = 1 - Math.exp(-response.level * 3.2);
    drive += (push - drive) * (1 - Math.exp(-dt * 5.5));
    phase += dt * (0.45 + drive * 1.4 + impulse * 0.95);
    context.fillStyle = '#080509';
    context.fillRect(-w / 2, -h / 2, w, h);

    const radius = Math.hypot(w, h) * 0.61;
    const x = Math.sin(phase * 0.61) * w * 0.11;
    const y = Math.cos(phase * 0.83) * h * 0.10;
    const core = context.createRadialGradient(x, y, 0, x, y, radius * 0.54);
    core.addColorStop(0, '#e99bd450');
    core.addColorStop(0.19, '#9b397858');
    core.addColorStop(0.59, '#42153629');
    core.addColorStop(1, '#1f091800');
    context.fillStyle = core;
    context.fillRect(-w / 2, -h / 2, w, h);
    context.globalCompositeOperation = 'screen';
    context.lineCap = 'round';
    context.lineJoin = 'round';

    for (let band = 0; band < frequencyCount; band++) {
      const energy = spectrum[band];
      const depth = ((band + phase * (1.36 + drive * 0.54)) % frequencyCount) / frequencyCount;
      const distance = radius * (0.043 + depth ** 1.77 * (1 + energy * 0.22));
      const envelope = Math.min(1, depth * 7, (1 - depth) * 7);
      const path = new Path2D();
      const streaks = new Path2D();
      for (let arm = 0; arm < 5; arm++) {
        const offset = arm * TAU / 5 + phase * 0.24 + depth * 2.22 + energy * 0.17;
        const extent = 0.29 + depth * 0.39 + energy * 0.40;
        for (let segment = 0; segment <= 13; segment++) {
          const ratio = segment / 13;
          const angle = offset + (ratio - 0.5) * extent;
          const turbulence = 1 + 0.25 * Math.sin(angle * 2.6 + depth * 4.8 - phase * 0.62)
            + 0.12 * Math.cos(angle * 4 + depth * 10.2);
          const length = distance * turbulence * (0.77 + ratio * 0.52);
          const px = x + Math.cos(angle) * length;
          const py = y + Math.sin(angle) * length * (0.73 + 0.19 * Math.sin(depth * 3.1 + phase * 0.45));
          if (segment === 0) path.moveTo(px, py);
          else path.lineTo(px, py);
          if (segment % 2 === 0) {
            const trail = 0.018 + depth * 0.074 + energy * 0.075;
            streaks.moveTo(x + (px - x) * (1 - trail), y + (py - y) * (1 - trail));
            streaks.lineTo(x + (px - x) * (1 + trail), y + (py - y) * (1 + trail));
          }
        }
      }
      const color = colors[(band + Math.floor(band / 6)) % colors.length];
      const width = (1.3 + depth * 12 + energy * 11) * (0.91 + impulse * 0.37);
      context.strokeStyle = color;
      context.globalAlpha = envelope * (0.045 + energy * 0.07);
      context.lineWidth = width * 8.1;
      context.stroke(path);
      context.globalAlpha = envelope * (0.12 + energy * 0.18);
      context.lineWidth = width * 4.9;
      context.stroke(path);
      context.globalAlpha = envelope * (0.19 + energy * 0.33);
      context.lineWidth = width * 1.42;
      context.stroke(path);
      context.strokeStyle = colors[(band + 2) % colors.length];
      context.globalAlpha = envelope * (0.14 + energy * 0.43);
      context.lineWidth = width * 0.30;
      context.stroke(streaks);
    }

    context.globalCompositeOperation = 'source-over';
    const vignette = context.createRadialGradient(x, y, radius * 0.19, x, y, radius);
    vignette.addColorStop(0, '#02010600');
    vignette.addColorStop(0.79, '#0201061a');
    vignette.addColorStop(1, '#020106c8');
    context.globalAlpha = 1;
    context.fillStyle = vignette;
    context.fillRect(-w / 2, -h / 2, w, h);
  };
}
