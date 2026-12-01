const video = document.querySelector('#animation');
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

let selectedCue = firstCue;

function elapsed(seconds) {
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function updateTransport() {
  const durationKnown = Number.isFinite(video.duration) && video.duration > 0;
  const duration = durationKnown ? video.duration : Number(selectedCue.dataset.duration);
  const position = video.readyState > 0 ? video.currentTime : 0;
  const playing = !video.paused && !video.ended;

  playToggle.textContent = playing ? 'Pause' : video.ended ? 'Replay' : 'Play';
  playCover.hidden = playing || Boolean(video.error);
  playCover.setAttribute('aria-label', video.ended ? 'Replay selected cue' : 'Play selected cue');
  seek.disabled = !durationKnown;
  seek.max = duration;
  seek.value = position;
  seek.setAttribute('aria-valuetext', `${elapsed(position)} of ${elapsed(duration)}`);
  clock.textContent = `${elapsed(position)} / ${elapsed(duration)}`;
}

function showMessage(message = '') {
  playbackMessage.hidden = !message;
  playbackMessage.textContent = message;
}

function loadCue(cue) {
  if (cue === selectedCue) return;

  selectedCue.removeAttribute('aria-current');
  selectedCue = cue;
  cue.setAttribute('aria-current', 'true');

  const label = `Cue ${cue.dataset.cue}`;
  const title = cue.querySelector('.cue-title').textContent;
  nowCue.textContent = label;
  nowTitle.textContent = title;
  nowSource.textContent = cue.dataset.source;
  nowDescription.textContent = cue.dataset.description;
  announcement.textContent = `${label} · ${title} selected`;

  video.pause();
  showMessage();
  video.poster = cue.querySelector('img').src;
  video.src = cue.href;
  video.setAttribute('aria-label', `${label} · ${title}`);
  video.load();
  updateTransport();
}

async function togglePlayback(moveFocus = false) {
  if (!video.paused && !video.ended) {
    video.pause();
    return;
  }

  showMessage();
  if (video.error) video.load();
  if (video.ended) video.currentTime = 0;
  try {
    await video.play();
    if (moveFocus) playToggle.focus({ preventScroll: true });
  } catch (error) {
    if (error.name !== 'AbortError') showMessage('Playback is unavailable. Press Play to try again.');
  }
}

function loadFromAddress() {
  const match = /^#cue-(\d{2})$/.exec(location.hash);
  if (match) loadCue(cueIndex.get(match[1]) ?? firstCue);
  if (!location.hash) loadCue(firstCue);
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

for (const event of ['loadedmetadata', 'durationchange', 'timeupdate', 'play', 'pause', 'ended', 'emptied']) {
  video.addEventListener(event, updateTransport);
}
video.addEventListener('error', () => {
  showMessage('The video could not load. Press Play to retry.');
  updateTransport();
});

playCover.addEventListener('click', () => togglePlayback(true));
playToggle.addEventListener('click', () => togglePlayback());
seek.addEventListener('input', () => {
  video.currentTime = seek.valueAsNumber;
  updateTransport();
});

const screenFullscreen = document.fullscreenEnabled && typeof screen.requestFullscreen === 'function';
const videoFullscreen = typeof video.webkitEnterFullscreen === 'function';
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
    if (screenFullscreen) {
      await screen.requestFullscreen();
      return;
    }
    if (videoFullscreen) {
      video.webkitEnterFullscreen();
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
video.controls = false;
transport.hidden = false;
loadFromAddress();
updateTransport();
