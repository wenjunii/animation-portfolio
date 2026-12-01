import { CueRenderer } from './renderer.js';

const canvas = document.querySelector('#animation');
const poster = document.querySelector('#poster');
const viewer = document.querySelector('#viewer');
const screen = document.querySelector('#screen');
const transport = document.querySelector('#transport');
const playCover = document.querySelector('#play-cover');
const playToggle = document.querySelector('#play-toggle');
const seek = document.querySelector('#seek');
const clock = document.querySelector('#clock');
const fullscreen = document.querySelector('#fullscreen');
const playbackMessage = document.querySelector('#playback-message');
const announcement = document.querySelector('#cue-announcement');
const nowCue = document.querySelector('#now-cue');
const nowTitle = document.querySelector('#now-title');
const nowSource = document.querySelector('#now-source');
const nowDescription = document.querySelector('#now-description');
const cueIndex = new Map([...document.querySelectorAll('[data-cue]')].map(cue => [cue.dataset.cue, cue]));
const firstCue = cueIndex.get('09');
const framesPerSecond = 30;

let selectedCue;
let renderer;
let presets;
let revision = 0;
let ready = false;
let loading = false;
let playing = false;
let duration = 0;
let position = 0;
let startedAt;
let animation;
let paintedFrame;

function elapsed(seconds) {
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function updateTransport() {
  const ended = ready && position >= duration;
  playToggle.disabled = !ready;
  playToggle.textContent = playing ? 'Pause' : ended ? 'Replay' : 'Play';
  playCover.hidden = !ready || playing;
  playCover.setAttribute('aria-label', ended ? 'Replay selected cue' : 'Play selected cue');
  seek.disabled = !ready;
  seek.max = duration || 1;
  seek.value = position;
  seek.setAttribute('aria-valuetext', `${elapsed(position)} of ${elapsed(duration)}`);
  clock.textContent = `${elapsed(position)} / ${elapsed(duration)}`;
}

function showMessage(message = '') {
  playbackMessage.hidden = !message;
  playbackMessage.textContent = message;
}

function stopPlayback() {
  cancelAnimationFrame(animation);
  playing = false;
  startedAt = undefined;
}

function showStill(message) {
  stopPlayback();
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
  duration = 0;
  position = 0;
  showStill('Loading live shader…');
  try {
    renderer ??= new CueRenderer(canvas);
    const currentRenderer = renderer;
    const settings = (await loadPresets())[number];
    const active = await currentRenderer.prepare(settings);
    if (selection !== revision) return;

    currentRenderer.select(active);
    duration = settings.duration;
    canvas.hidden = false;
    poster.hidden = true;
    currentRenderer.draw(0);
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
  startedAt ??= timestamp - position * 1000;
  position = Math.min(duration, (timestamp - startedAt) / 1000);
  const frame = Math.min(Math.floor(position * framesPerSecond), Math.ceil(duration * framesPerSecond) - 1);
  if (frame !== paintedFrame) {
    renderer.draw(frame / framesPerSecond);
    paintedFrame = frame;
  }
  if (position < duration) animation = requestAnimationFrame(tick);
  else stopPlayback();
  updateTransport();
}

function togglePlayback(moveFocus = false) {
  if (!ready) return;
  if (playing) {
    stopPlayback();
  } else {
    if (position >= duration) position = 0;
    playing = true;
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
    if (!event.detail) fullscreen.focus({ preventScroll: true });
  });
}

playCover.addEventListener('click', () => togglePlayback(true));
playToggle.addEventListener('click', () => togglePlayback());
seek.addEventListener('input', () => {
  if (!ready) return;
  position = seek.valueAsNumber;
  startedAt = undefined;
  paintedFrame = undefined;
  renderer.draw(Math.min(position, duration - 1 / framesPerSecond));
  updateTransport();
});

new ResizeObserver(() => {
  if (ready && !playing) renderer.draw(Math.min(position, duration - 1 / framesPerSecond));
}).observe(canvas.parentElement);

canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  revision++;
  renderer = undefined;
  loading = false;
  showStill('The browser paused live rendering.');
});
canvas.addEventListener('webglcontextrestored', () => loadCue(selectedCue, true));

document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing) {
    stopPlayback();
    updateTransport();
  }
});

const outsideScreen = document.querySelectorAll('body > :not(main), main > :not(.viewer), .viewer > :not(.screen)');

function updateExpandButton() {
  const expanded = document.fullscreenElement === screen || screen.classList.contains('is-expanded');
  fullscreen.setAttribute('aria-label', expanded ? 'Close expanded player' : 'Expand player');
}

function setExpanded(expanded) {
  screen.classList.toggle('is-expanded', expanded);
  document.body.classList.toggle('viewer-expanded', expanded);
  for (const element of outsideScreen) element.inert = expanded;
  if (expanded) {
    screen.setAttribute('role', 'dialog');
    screen.setAttribute('aria-modal', 'true');
    screen.setAttribute('aria-label', 'Expanded cue player');
  } else {
    for (const attribute of ['role', 'aria-modal', 'aria-label']) screen.removeAttribute(attribute);
  }
  updateExpandButton();
  fullscreen.focus({ preventScroll: true });
}

fullscreen.addEventListener('click', async () => {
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
document.addEventListener('fullscreenchange', updateExpandButton);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && screen.classList.contains('is-expanded')) setExpanded(false);
});

window.addEventListener('hashchange', loadFromAddress);
transport.hidden = false;
loadFromAddress();
