// SPDX-License-Identifier: MIT

const galleryUrl = new URL('./media/gallery.json', import.meta.url);
const photoTemplate = document.querySelector('#media-photo-card');
const videoTemplate = document.querySelector('#media-video-card');
const youtubeHosts = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'www.youtube-nocookie.com']);

function youtubeId(link) {
  if (typeof link !== 'string') return;
  let url;
  try {
    url = new URL(link);
  } catch {
    return;
  }
  if (url.protocol !== 'https:') return;

  const [kind, segment] = url.pathname.split('/').filter(Boolean);
  let id;
  if (url.hostname === 'youtu.be') id = kind;
  else if (youtubeHosts.has(url.hostname)) {
    if (kind === 'watch') id = url.searchParams.get('v');
    else if (['embed', 'shorts', 'live'].includes(kind)) id = segment;
  }
  if (/^[a-zA-Z0-9_-]{11}$/.test(id ?? '')) return id;
}

function photoCard(photo) {
  if (typeof photo?.file !== 'string' || !photo.file.trim()) return;
  const card = photoTemplate.content.firstElementChild.cloneNode(true);
  const image = card.querySelector('img');
  image.src = new URL(encodeURIComponent(photo.file), galleryUrl).href;
  image.alt = photo.alt ?? '';

  const caption = card.querySelector('figcaption');
  caption.textContent = photo.caption ?? '';
  caption.hidden = !caption.textContent;
  return card;
}

function videoCard(video) {
  const id = youtubeId(video?.url);
  if (!id) return;
  const card = videoTemplate.content.firstElementChild.cloneNode(true);
  const title = video.title || 'YouTube video';
  const player = card.querySelector('iframe');
  player.title = title;
  player.src = 'https://www.youtube-nocookie.com/embed/' + id;
  card.querySelector('strong').textContent = title;

  const caption = card.querySelector('p');
  caption.textContent = video.caption ?? '';
  caption.hidden = !caption.textContent;

  const link = card.querySelector('a');
  link.href = 'https://www.youtube.com/watch?v=' + id;
  link.setAttribute('aria-label', 'Watch ' + title + ' on YouTube');
  return card;
}

function renderCards(container, entries, makeCard) {
  if (!Array.isArray(entries)) return;
  const cards = entries.map(makeCard).filter(Boolean);
  if (cards.length) container.replaceChildren(...cards);
}

async function loadGallery() {
  const response = await fetch(galleryUrl, { cache: 'no-cache' });
  if (!response.ok) throw new Error('Could not load the media list (' + response.status + ')');
  const { photos, videos } = await response.json();
  renderCards(document.querySelector('#media-photos'), photos, photoCard);
  renderCards(document.querySelector('#media-videos'), videos, videoCard);
}

loadGallery().catch(error => console.warn('Media could not load.', error));
