import { frequencyCount, openMicrophone } from './audio.mjs';
import { createProjection } from './branches.mjs';
import { createScenes, sceneKeys, sceneNames } from './scenes.mjs';
import { createSceneTransition } from './scene-transition.mjs';
import { createProjectionEditor } from './projection-editor.mjs';

const canvas = document.querySelector('canvas');
const blackout = document.querySelector('#blackout');
const microphone = document.querySelector('#microphone');
const preview = document.querySelector('#preview');
const fullscreen = document.querySelector('#fullscreen');
const sensitivity = document.querySelector('#sensitivity');
const gain = document.querySelector('#gain');
const meter = document.querySelector('#meter');
const message = document.querySelector('#message');
const state = document.querySelector('#state');
const scenePicker = document.querySelector('#scene');
const branches = createProjection(canvas);
const drawScene = createScenes(canvas, branches);
const idle = { attack: 0, level: 0, bands: [0, 0, 0], frequencies: new Float32Array(frequencyCount) };
const previewFrequencies = new Float32Array(frequencyCount);
const liveHint = 'Play softly, then strum. Adjust sensitivity to suit the room.';
const idleHint = 'Enable the mic, then play a soft note to set the sensitivity.';
const demoNotes = [
  { at: 0.05, attack: 0.25, bands: [0.75, 0.2, 0.05] },
  { at: 0.82, attack: 0.33, bands: [0.08, 0.27, 0.65] },
  { at: 1.5, attack: 0.41, bands: [0.2, 0.62, 0.18] },
  { at: 2.15, attack: 0.62, bands: [0.2, 0.43, 0.37] },
  { at: 3.04, attack: 0.95, bands: [0.37, 0.44, 0.19] },
  { at: 3.73, attack: 0.80, bands: [0.19, 0.42, 0.39] },
];

let input;
let mode = 'idle';
let wakeTimer;
let previewTime = 0;
let previousTime = performance.now();
let inputGain = 1;
let scene = 0;
const transition = createSceneTransition(selectScene);
let lastOpacity = 0;
const editor = createProjectionEditor(revealControls);

for (const [index, name] of sceneNames.entries()) {
  scenePicker.add(new Option(sceneKeys[index] + '  ·  ' + name, String(index)));
}

function selectScene(index) {
  if (index === scene) return;
  if (scene === 0) branches.clear();
  scene = index;
  scenePicker.value = String(index);
  canvas.setAttribute('aria-label', sceneNames[index] + ', an audio-reactive projection');
}

scenePicker.addEventListener('change', () => {
  transition.cancel();
  selectScene(Number(scenePicker.value));
});

function setMode(next, hint) {
  mode = next;
  state.dataset.mode = mode;
  state.lastChild.textContent = { idle: ' Standby', preview: ' Preview', live: ' Live mic' }[mode];
  microphone.textContent = mode === 'live' ? 'Stop microphone' : 'Start microphone';
  preview.setAttribute('aria-pressed', String(mode === 'preview'));
  meter.value = 0;
  message.textContent = hint;
}

function stopInput() {
  input?.stop();
  input = undefined;
}

microphone.addEventListener('click', async () => {
  if (input) {
    stopInput();
    setMode('idle', idleHint);
    return;
  }

  microphone.disabled = preview.disabled = true;
  message.textContent = 'Allow microphone access when your browser asks.';
  try {
    input = await openMicrophone();
    setMode('live', liveHint);
  } catch (error) {
    const reason = {
      NotAllowedError: 'Microphone access was blocked. Allow it in your browser and try again.',
      NotFoundError: 'No microphone found. Connect one and try again.',
      NotReadableError: 'Could not open the microphone. Check your system audio settings.',
    }[error.name];
    message.textContent = reason || error.message || 'Could not start the microphone.';
  } finally {
    microphone.disabled = preview.disabled = false;
  }
});

preview.addEventListener('click', () => {
  stopInput();
  if (mode === 'preview') {
    setMode('idle', idleHint);
    return;
  }
  previewTime = 0;
  setMode('preview', 'Silent preview of plucks and strums.');
});

sensitivity.addEventListener('input', () => {
  const decibels = sensitivity.valueAsNumber;
  inputGain = 10 ** (decibels / 20);
  const display = (decibels > 0 ? '+' : '') + decibels + ' dB';
  gain.value = display;
  sensitivity.setAttribute('aria-valuetext', display);
});

function revealControls() {
  clearTimeout(wakeTimer);
  document.body.classList.remove('presentation');
  if (document.fullscreenElement && !editor.editing) {
    wakeTimer = setTimeout(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      document.body.classList.add('presentation');
    }, 2200);
  }
}

async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    message.textContent = 'Use your browser’s full-screen mode (F11 on Windows).';
  }
}

fullscreen.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', () => {
  fullscreen.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
  revealControls();
});
window.addEventListener('pointermove', () => {
  if (document.fullscreenElement) revealControls();
});
window.addEventListener('keydown', event => {
  if (editor.handleKey(event)) return;
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.defaultPrevented) return;
  const index = event.key.length === 1 ? sceneKeys.indexOf(event.key.toUpperCase()) : -1;
  if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight')
    && event.target !== sensitivity && event.target !== scenePicker) {
    event.preventDefault();
    const next = (transition.target ?? scene) + (event.key === 'ArrowRight' ? 1 : -1);
    transition.queue((next + sceneNames.length) % sceneNames.length);
  } else if (index !== -1 && index < sceneNames.length && event.target !== scenePicker) {
    transition.cancel();
    selectScene(index);
  } else if (event.key.toLowerCase() === 'f') {
    void toggleFullscreen();
  } else if (document.fullscreenElement) revealControls();
});
window.addEventListener('pagehide', () => {
  if (mode === 'live') {
    stopInput();
    setMode('idle', idleHint);
  }
});

function readPreview(dt) {
  const last = previewTime;
  previewTime = (previewTime + dt) % 5.9;
  const onset = demoNotes.find(note => note.at > (previewTime < last ? 0 : last) && note.at <= previewTime);
  const ringing = demoNotes.findLast(note => note.at <= previewTime);
  const level = ringing ? ringing.attack * Math.exp(-(previewTime - ringing.at) / 0.47) : 0;
  const bands = ringing?.bands ?? idle.bands;
  for (let bin = 0; bin < frequencyCount; bin++) {
    const register = Math.floor(bin / 8);
    const offset = bin % 8 - 2 - register;
    const harmonic = 0.18 + 0.82 * Math.exp(-(offset ** 2) / 5);
    previewFrequencies[bin] = Math.min(1, level * bands[register] * harmonic * 2.6);
  }
  return { attack: onset?.attack ?? 0, bands, frequencies: previewFrequencies, level };
}

function animate(now) {
  const elapsed = Math.max(0, (now - previousTime) / 1000);
  const dt = Math.min(elapsed, 0.05);
  previousTime = now;
  const opacity = transition.step(elapsed);
  if (opacity !== lastOpacity) {
    blackout.style.opacity = opacity;
    lastOpacity = opacity;
  }
  const response = input?.read(dt, inputGain) ?? (mode === 'preview' ? readPreview(dt) : idle);
  meter.value = input ? response.level : 0;
  drawScene(scene, dt, response, now / 1000);
  requestAnimationFrame(animate);
}

requestAnimationFrame(animate);
