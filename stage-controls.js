// SPDX-License-Identifier: MIT

const controlsIdleDelay = 2500;

function clampOffset(value, limit) {
  return Math.max(-limit, Math.min(limit, value));
}

export function setupFullscreen(screen, canvas, button, redraw, isPlaying) {
  const outsideScreen = document.querySelectorAll('body > :not(main), main > :not(.viewer), .viewer > :not(.screen)');
  const pan = { x: 0, y: 0 };
  let idleTimer;
  let pointer;
  let keyboardInput = false;

  function isFullscreen() {
    return document.fullscreenElement === screen || screen.classList.contains('is-expanded');
  }

  function showControls() {
    if (!isFullscreen()) return;
    clearTimeout(idleTimer);
    screen.classList.remove('controls-idle');
    if (!isPlaying()) return;
    idleTimer = setTimeout(() => {
      const keyboardFocus = keyboardInput && screen.contains(document.activeElement);
      if (!pointer && !keyboardFocus) screen.classList.add('controls-idle');
    }, controlsIdleDelay);
  }

  function clearPointer() {
    const id = pointer?.id;
    pointer = undefined;
    screen.classList.remove('is-panning');
    if (id !== undefined && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }

  function endPointer(event) {
    if (pointer?.id !== event.pointerId) return;
    clearPointer();
    showControls();
  }

  function syncFullscreen() {
    const expanded = isFullscreen();
    button.setAttribute('aria-label', expanded ? 'Exit fullscreen' : 'Enter fullscreen');
    if (expanded) showControls();
    else {
      clearTimeout(idleTimer);
      clearPointer();
      screen.classList.remove('controls-idle');
      pan.x = 0;
      pan.y = 0;
    }
    redraw();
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
    syncFullscreen();
    button.focus({ preventScroll: true });
  }

  button.addEventListener('click', async () => {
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
  document.addEventListener('fullscreenchange', syncFullscreen);

  screen.addEventListener('pointerdown', event => {
    keyboardInput = false;
    if (!isFullscreen()) return;
    if (event.isPrimary && event.button === 0) {
      pointer = { id: event.pointerId };
      if (event.target === canvas) {
        event.preventDefault();
        const height = Math.max(1, canvas.clientHeight);
        pointer.drag = {
          x: event.clientX,
          y: event.clientY,
          panX: pan.x,
          panY: pan.y,
          height,
          aspect: canvas.clientWidth / height,
        };
        canvas.setPointerCapture(event.pointerId);
        screen.classList.add('is-panning');
      }
    }
    showControls();
  });

  screen.addEventListener('pointermove', event => {
    keyboardInput = false;
    showControls();
    const drag = pointer?.drag;
    if (!drag || pointer.id !== event.pointerId) return;
    pan.x = clampOffset(drag.panX + (event.clientX - drag.x) / drag.height, drag.aspect);
    pan.y = clampOffset(drag.panY + (event.clientY - drag.y) / drag.height, 1);
    redraw();
  });

  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('lostpointercapture', endPointer);
  screen.addEventListener('focusin', showControls);
  screen.addEventListener('focusout', showControls);
  document.addEventListener('keydown', event => {
    keyboardInput = true;
    if (event.key === 'Escape' && screen.classList.contains('is-expanded')) setExpanded(false);
    else showControls();
  });

  button.disabled = false;
  return { isFullscreen, pan, showControls };
}
