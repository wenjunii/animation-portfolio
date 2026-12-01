import { CueRenderer } from './renderer.js';

const canvas = document.querySelector('#animation');
const poster = document.querySelector('#poster');
const viewer = document.querySelector('#viewer');
const screen = document.querySelector('#screen');
const transport = document.querySelector('#transport');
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

let selectedCue;
let renderer;
let presets;
let revision = 0;
let ready = false;
let loading = false;
let playing = false;
let position = 0;
let startedAt;
let animation;
let paintedFrame;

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
  playToggle.disabled = !ready;
  playToggle.textContent = playing ? 'Pause' : 'Play';
  stopToggle.disabled = !ready || (!playing && position === 0);
  playCover.hidden = !ready || playing;
  seek.disabled = !ready;
  updatePosition();
}

function showMessage(message = '') {
  playbackMessage.hidden = !message;
  playbackMessage.textContent = message;
}

function isFullscreen() {
  return document.fullscreenElement === screen || screen.classList.contains('is-expanded');
}

function drawCue(seconds) {
  renderer.draw(seconds, isFullscreen());
}

function pausePlayback() {
  cancelAnimationFrame(animation);
  playing = false;
  startedAt = undefined;
}

function showStill(message) {
  pausePlayback();
  ready = false;
  canvas.hidden = true;
  poster.hidden = false;
  showMessage(message);
  updateTransport();
}

function loadPresets() {
  if (!presets) {
    presets = fetch(new URL('./shaders/cues.json', import.meta.url)).then(response => {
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
  poster.src = cue.querySelector('img').src;
  poster.alt = `${title}, cue ${number}`;
  canvas.setAttribute('aria-label', `${label} · ${title}`);

  loading = true;
  position = 0;
  seek.max = seekInterval;
  showStill('Loading live shader…');
  try {
    renderer ??= new CueRenderer(canvas);
    const currentRenderer = renderer;
    const settings = (await loadPresets())[number];
    const active = await currentRenderer.prepare(settings);
    if (selection !== revision) return;

    currentRenderer.select(active);
    canvas.hidden = false;
    poster.hidden = true;
    drawCue(0);
    ready = true;
    showMessage();
  } catch (error) {
    if (selection !== revision) return;
    console.error(error);
    showStill(renderer ? 'The live shader could not load. Select the cue to retry.' : 'Live playback requires WebGL 2.');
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
  if (!ready) return;
  if (playing) {
    pausePlayback();
  } else {
    playing = true;
    startedAt = performance.now() - position * 1000;
    paintedFrame = undefined;
    animation = requestAnimationFrame(tick);
    if (moveFocus) playToggle.focus({ preventScroll: true });
  }
  updateTransport();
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
    if (!event.detail) fullscreenButton.focus({ preventScroll: true });
  });
}

playCover.addEventListener('click', () => togglePlayback(true));
playToggle.addEventListener('click', () => togglePlayback());
stopToggle.addEventListener('click', () => {
  pausePlayback();
  position = 0;
  seek.max = seekInterval;
  drawCue(position);
  updateTransport();
  playToggle.focus({ preventScroll: true });
});
seek.addEventListener('input', () => {
  if (!ready) return;
  position = seek.valueAsNumber;
  if (playing) startedAt = performance.now() - position * 1000;
  paintedFrame = undefined;
  drawCue(position);
  updateTransport();
});

new ResizeObserver(() => {
  if (ready && !playing) drawCue(position);
}).observe(canvas.parentElement);

canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  revision++;
  renderer = undefined;
  loading = false;
  showStill('The browser paused live rendering.');
});
canvas.addEventListener('webglcontextrestored', () => loadCue(selectedCue, true));

const outsideScreen = document.querySelectorAll('body > :not(main), main > :not(.viewer), .viewer > :not(.screen)');

function updateFullscreenButton() {
  fullscreenButton.setAttribute('aria-label', isFullscreen() ? 'Exit fullscreen' : 'Enter fullscreen');
}

function setExpanded(expanded) {
  screen.classList.toggle('is-expanded', expanded);
  document.body.classList.toggle('viewer-expanded', expanded);
  for (const element of outsideScreen) element.inert = expanded;
  if (expanded) {
    screen.setAttribute('role', 'dialog');
    screen.setAttribute('aria-modal', 'true');
    screen.setAttribute('aria-label', 'Fullscreen cue player');
  } else {
    for (const attribute of ['role', 'aria-modal', 'aria-label']) screen.removeAttribute(attribute);
  }
  updateFullscreenButton();
  fullscreenButton.focus({ preventScroll: true });
}

fullscreenButton.addEventListener('click', async () => {
  if (screen.classList.contains('is-expanded')) {
    setExpanded(false);
    return;
  }
  try {
    if (document.fullscreenElement === screen) {
      await document.exitFullscreen();
      return;
    }
    if (document.fullscreenEnabled && screen.requestFullscreen) {
      await screen.requestFullscreen();
      return;
    }
  } catch {
    // Embedded browsers can decline native fullscreen.
  }
  setExpanded(true);
});
document.addEventListener('fullscreenchange', updateFullscreenButton);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && screen.classList.contains('is-expanded')) setExpanded(false);
});

window.addEventListener('hashchange', loadFromAddress);
transport.hidden = false;
loadFromAddress();
