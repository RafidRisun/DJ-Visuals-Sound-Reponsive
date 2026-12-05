const bandEdges = [65, 230, 850, 4200];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const frequencyCount = 24;
const frequencyEdges = Array.from({ length: frequencyCount + 1 }, (_, band) =>
  65 * (6000 / 65) ** (band / frequencyCount));
export const frequencyCenters = frequencyEdges.slice(0, -1).map((edge, band) =>
  Math.sqrt(edge * frequencyEdges[band + 1]));

function bandEnergy(spectrum, binWidth, low, high) {
  const start = Math.ceil(low / binWidth);
  const end = Math.min(spectrum.length, Math.ceil(high / binWidth));
  let energy = 0;
  for (let i = start; i < end; i++) energy += 10 ** (spectrum[i] / 10);
  return Math.sqrt(energy);
}

export function createAudioResponse() {
  let envelope = 0;
  let baseline = 0;
  let previous = 0;
  let cooldown = 0;
  const bands = [0, 0, 0];
  const frequencies = new Float32Array(frequencyCount);
  const magnitudes = new Float32Array(frequencyCount);

  return function read(waveform, spectrum, sampleRate, dt, sensitivity = 1) {
    let sumSquares = 0;
    for (const sample of waveform) sumSquares += sample * sample;
    const rms = Math.sqrt(sumSquares / waveform.length) * sensitivity;
    // Keep attack detection responsive even when the display level is saturated.
    const level = Math.log2(Math.max(1, rms / 0.0025)) / 5.4;

    cooldown = Math.max(0, cooldown - dt);
    let attack = 0;
    if (cooldown === 0 && level > 0.1 && level - previous > 0.035 && level - baseline > 0.07) {
      attack = clamp(level * 0.75 + (level - baseline) * 0.3, 0, 1);
      cooldown = 0.085;
    }
    previous = level;
    baseline += (level - baseline) * (1 - Math.exp(-dt / 0.13));
    const displayLevel = Math.min(1, level);
    envelope += (displayLevel - envelope) * (1 - Math.exp(-dt / (displayLevel > envelope ? 0.055 : 0.26)));

    const binWidth = sampleRate / (2 * spectrum.length);
    let total = 0;
    for (let band = 0; band < bands.length; band++) {
      bands[band] = bandEnergy(spectrum, binWidth, bandEdges[band], bandEdges[band + 1]);
      total += bands[band];
    }
    if (total > 0) {
      for (let band = 0; band < bands.length; band++) bands[band] /= total;
    }

    let peak = 0;
    for (let band = 0; band < frequencyCount; band++) {
      magnitudes[band] = bandEnergy(spectrum, binWidth, frequencyEdges[band], frequencyEdges[band + 1]);
      peak = Math.max(peak, magnitudes[band]);
    }
    for (let band = 0; band < frequencyCount; band++) {
      const magnitude = peak > 0 ? Math.max(0, magnitudes[band] / peak - 0.025) : 0;
      const target = Math.min(1, envelope * 1.24) * magnitude ** 0.74;
      const time = target > frequencies[band] ? 0.035 : 0.21;
      frequencies[band] += (target - frequencies[band]) * (1 - Math.exp(-dt / time));
    }
    return { attack, level: envelope, bands, frequencies };
  };
}

export async function openMicrophone() {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Microphone access requires localhost or HTTPS.');
  }
  const context = new AudioContext();
  let stream;
  try {
    await context.resume();
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    const input = context.createMediaStreamSource(stream);
    const filter = context.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 62;
    const analyser = context.createAnalyser();
    analyser.fftSize = context.sampleRate > 56000 ? 8192 : 4096;
    analyser.smoothingTimeConstant = 0.28;
    input.connect(filter).connect(analyser);

    const waveform = new Float32Array(analyser.fftSize);
    const attackWindow = waveform.subarray(-Math.round(context.sampleRate * 0.035));
    const spectrum = new Float32Array(analyser.frequencyBinCount);
    const response = createAudioResponse();
    return {
      read(dt, sensitivity) {
        analyser.getFloatTimeDomainData(waveform);
        analyser.getFloatFrequencyData(spectrum);
        // Use recent samples for attacks, with a longer window for low-frequency FFT resolution.
        return response(attackWindow, spectrum, context.sampleRate, dt, sensitivity);
      },
      stop() {
        stream.getTracks().forEach(track => track.stop());
        void context.close();
      },
    };
  } catch (error) {
    stream?.getTracks().forEach(track => track.stop());
    await context.close();
    throw error;
  }
}
