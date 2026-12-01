// SPDX-License-Identifier: MIT

import { CueRenderer } from './renderer.js?v=20261130.5';

const scriptVersion = new URL(import.meta.url).search;
const cueSettingsUrl = new URL('./shaders/cues.json', import.meta.url);
cueSettingsUrl.search = scriptVersion;

const canvas = document.querySelector('#animation');
const viewer = document.querySelector('#viewer');
const screen = document.querySelector('#screen');
const playCover = document.querySelector('#play-cover');
const playToggle = document.querySelector('#play-toggle');
const stopToggle = document.querySelector('#stop-toggle');
const seek = document.querySelector('#seek');
const clock = document.querySelector('#clock');
const fullscreenButton = document.querySelector('#fullscreen');
const playbackMessage = document.querySelector('#playback-message');
const announcement = document.querySelector('#cue-announcement');
const nowCue = document.querySelector('#now-cue');
const nowTitle = document.querySelector('#now-title');
const nowSource = document.querySelector('#now-source');
const nowDescription = document.querySelector('#now-description');
const cueIndex = new Map([...document.querySelectorAll('[data-cue]')].map(cue => [cue.dataset.cue, cue]));
const firstCue = cueIndex.get('09');
const framesPerSecond = 30;
const seekInterval = 60;

let poster = document.querySelector('#poster');
let selectedCue;
let renderer;
let presets;
let revision = 0;
let ready = false;
let loading = false;
let playRequested = false;
let position = 0;
let startedAt;
let animation;
let paintedFrame;
let viewFrame;
let fullscreen;

function elapsed(seconds) {
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const remainder = String(total % 60).padStart(2, '0');
  if (minutes < 60) return `${minutes}:${remainder}`;
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}:${remainder}`;
}

function updatePosition() {
  const nextLimit = Math.ceil(position / seekInterval) * seekInterval;
  if (nextLimit > Number(seek.max)) seek.max = nextLimit;
  seek.value = position;
  const label = elapsed(position);
  if (clock.textContent !== label) {
    clock.textContent = label;
    seek.setAttribute('aria-valuetext', label);
  }
}

function updateTransport() {
  playToggle.disabled = !ready && !loading;
  playToggle.textContent = playRequested ? 'Pause' : 'Play';
  stopToggle.disabled = !playRequested && (!ready || position === 0);
  playCover.hidden = !ready || playRequested;
  seek.disabled = !ready;
  if (loading) {
    const cue = nowCue.textContent;
    showMessage(playRequested ? `Loading ${cue} for playback…` : `Loading ${cue}…`);
  }
  updatePosition();
  fullscreen?.showControls();
}

function showMessage(message = '') {
  playbackMessage.hidden = !message;
  playbackMessage.textContent = message;
}

function drawCue(seconds) {
  renderer.draw(seconds, fullscreen?.isFullscreen() ?? false, fullscreen?.pan);
}

function redrawPaused() {
  if (!ready || playRequested || viewFrame !== undefined) return;
  viewFrame = requestAnimationFrame(() => {
    viewFrame = undefined;
    if (ready && !playRequested) drawCue(position);
  });
}

function pauseClock() {
  cancelAnimationFrame(animation);
  startedAt = undefined;
}

function startClock() {
  startedAt = performance.now() - position * 1000;
  paintedFrame = undefined;
  animation = requestAnimationFrame(tick);
}

function showStill() {
  pauseClock();
  ready = false;
  canvas.hidden = true;
  poster.hidden = false;
}

function loadPresets() {
  if (!presets) {
    presets = fetch(cueSettingsUrl).then(response => {
      if (!response.ok) throw new Error(`Could not load cue settings (${response.status})`);
      return response.json();
    }).catch(error => {
      presets = undefined;
      throw error;
    });
  }
  return presets;
}

async function loadCue(cue, force = false) {
  if (!force && cue === selectedCue && (loading || ready)) return;
  const selection = ++revision;
  selectedCue?.removeAttribute('aria-current');
  selectedCue = cue;
  cue.setAttribute('aria-current', 'true');

  const number = cue.dataset.cue;
  const label = `Cue ${number}`;
  const title = cue.querySelector('.cue-title').textContent;
  nowCue.textContent = label;
  nowTitle.textContent = title;
  nowSource.textContent = cue.dataset.source;
  nowDescription.textContent = cue.dataset.description;
  announcement.textContent = `${label} · ${title} selected`;
  const thumbnail = cue.querySelector('img');
  if (poster.src !== thumbnail.src) {
    const nextPoster = thumbnail.cloneNode();
    nextPoster.id = poster.id;
    nextPoster.loading = 'eager';
    poster.replaceWith(nextPoster);
    poster = nextPoster;
  }
  poster.alt = `${title}, cue ${number}`;
  canvas.setAttribute('aria-label', `${label} · ${title}`);

  loading = true;
  position = 0;
  seek.max = seekInterval;
  showStill();
  updateTransport();
  try {
    renderer ??= new CueRenderer(canvas);
    const currentRenderer = renderer;
    const settings = (await loadPresets())[number];
    if (selection !== revision) return;
    const active = await currentRenderer.prepare(settings);
    if (selection !== revision) return;

    currentRenderer.select(active);
    canvas.hidden = false;
    poster.hidden = true;
    drawCue(0);
    ready = true;
    if (playRequested) startClock();
    showMessage();
  } catch (error) {
    if (selection !== revision) return;
    console.error(error);
    playRequested = false;
    showStill();
    showMessage(renderer ? 'The live shader could not load. Select the cue to retry.' : 'Live playback requires WebGL 2.');
  } finally {
    if (selection === revision) {
      loading = false;
      updateTransport();
    }
  }
}

function tick(timestamp) {
  position = Math.max(position, (timestamp - startedAt) / 1000);
  const frame = Math.floor(position * framesPerSecond);
  if (frame !== paintedFrame) {
    drawCue(frame / framesPerSecond);
    paintedFrame = frame;
    updatePosition();
  }
  animation = requestAnimationFrame(tick);
}

function togglePlayback(moveFocus = false) {
  if (!ready && !loading) return;
  playRequested = !playRequested;
  if (!playRequested) pauseClock();
  else if (ready) startClock();
  updateTransport();
  if (moveFocus) playToggle.focus({ preventScroll: true });
}

function loadFromAddress() {
  const match = /^#cue-(\d{2})$/.exec(location.hash);
  if (match || !selectedCue || !location.hash) loadCue(cueIndex.get(match?.[1]) ?? firstCue);
}

for (const [number, cue] of cueIndex) {
  cue.addEventListener('click', event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const hash = `#cue-${number}`;
    if (location.hash !== hash) history.pushState(null, '', hash);
    loadCue(cue);
    viewer.scrollIntoView({ block: 'start' });
    if (!event.detail) playToggle.focus({ preventScroll: true });
  });
}

playCover.addEventListener('click', () => togglePlayback(true));
playToggle.addEventListener('click', () => togglePlayback());
stopToggle.addEventListener('click', () => {
  playRequested = false;
  pauseClock();
  position = 0;
  seek.max = seekInterval;
  if (ready) drawCue(position);
  updateTransport();
  playToggle.focus({ preventScroll: true });
});
seek.addEventListener('input', () => {
  if (!ready) return;
  position = seek.valueAsNumber;
  if (playRequested) startedAt = performance.now() - position * 1000;
  paintedFrame = undefined;
  drawCue(position);
  updateTransport();
});

new ResizeObserver(redrawPaused).observe(canvas.parentElement);

canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  revision++;
  renderer = undefined;
  loading = false;
  playRequested = false;
  showStill();
  showMessage('The browser paused live rendering.');
  updateTransport();
});
canvas.addEventListener('webglcontextrestored', () => loadCue(selectedCue, true));

window.addEventListener('hashchange', loadFromAddress);
loadFromAddress();

import('./stage-controls.js' + scriptVersion).then(({ setupFullscreen }) => {
  fullscreen = setupFullscreen(screen, canvas, fullscreenButton, redrawPaused, () => ready && playRequested);
}).catch(error => {
  fullscreenButton.setAttribute('aria-label', 'Fullscreen unavailable');
  console.warn('Fullscreen controls could not load.', error);
});
