// The readable edition is plain HTML. A temporary copy supplies the moving face.
const stage = document.querySelector('.paper-stage');
const sheet = document.getElementById('gazete');
const plane = stage.querySelector('.paper-plane');
const leaf = stage.querySelector('.paper-leaf');
const inside = leaf.querySelector('.leaf-inside');
const toggle = document.querySelector('[data-fold]');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let position = 0;
let target = 0;
let frame;
let sheetHeight = sheet.offsetHeight;

function draw(progress) {
  position = progress;
  stage.style.height = progress ? `${sheetHeight * (1 - progress * .5)}px` : '';
  plane.style.transform = progress ? `rotate(${-.36 - 2 * progress}deg) scale(${1 - .13 * progress})` : '';
  plane.style.transformOrigin = '50% 0';
  leaf.style.setProperty('--angle', `${180 * progress}deg`);
  leaf.style.setProperty('--shade', Math.sin(progress * Math.PI).toFixed(3));
  stage.toggleAttribute('data-folding', progress > 0);
  stage.toggleAttribute('data-closed', progress === 1);
  leaf.hidden = progress === 0;
  sheet.inert = progress > 0;
  if (progress) sheet.setAttribute('aria-hidden', 'true');
  else sheet.removeAttribute('aria-hidden');
  if (!progress) inside.replaceChildren();
}

function prepare() {
  if (inside.firstChild) return;
  const copy = visualCopy(sheet);
  copy.classList.add('print-copy');
  inside.append(copy);
}

function turn(closed, immediate = false) {
  cancelAnimationFrame(frame);
  target = Number(closed);
  toggle.textContent = closed ? 'Gazeteyi aç' : 'Gazeteyi katla';
  toggle.setAttribute('aria-expanded', String(!closed));
  if (closed || position) prepare();
  if (reduced.matches || immediate || position === target) return draw(target);
  const start = position;
  const since = performance.now();
  const duration = 1120 * Math.abs(target - start);
  function tick(now) {
    const t = Math.min(1, (now - since) / duration);
    const easing = (1 - Math.cos(t * Math.PI)) / 2;
    draw(t === 1 ? target : start + (target - start) * easing);
    if (t < 1) frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
}

toggle.hidden = false;
toggle.addEventListener('click', () => turn(!target));
stage.addEventListener('click', () => { if (target) turn(false); });
reduced.addEventListener('change', () => turn(target, true));
new ResizeObserver(() => {
  sheetHeight = sheet.offsetHeight;
  if (position) draw(position);
}).observe(sheet);

// Open on the first visit in a tab. Returning readers keep their place.
let firstVisit = stage.dataset.folio === '1' && !location.hash;
try {
  firstVisit &&= !sessionStorage.getItem('persona-paper-opened');
  sessionStorage.setItem('persona-paper-opened', '1');
} catch { /* Storage is optional. */ }
if (firstVisit && !reduced.matches) {
  turn(true, true);
  frame = requestAnimationFrame(() => turn(false));
}

// Turn a real printed face over the destination sheet before following its link.
const turnLinks = [...stage.querySelectorAll('[data-turn]')];
const destination = turnLinks[0]?.href;
let incoming;
const forward = stage.dataset.folio === '1';
const grip = stage.querySelector('[data-grip]');
let activeTurn;
let gesture;
let suppressClick = false;

function fetchFacingPage() {
  incoming ??= fetch(destination, { signal: AbortSignal.timeout(2500) })
    .then(async response => {
      if (!response.ok) return null;
      const page = new DOMParser().parseFromString(await response.text(), 'text/html');
      return page.getElementById('gazete');
    }).catch(() => null);
  return incoming;
}

function visualCopy(source) {
  const copy = source.cloneNode(true);
  copy.removeAttribute('id');
  copy.removeAttribute('aria-hidden');
  copy.inert = true;
  for (const item of copy.querySelectorAll('[id]')) item.removeAttribute('id');
  return copy;
}

// The outward normal n points from the crease towards the picked-up edge.
// In sheet coordinates, s = n·point - fold is the distance past the crease.
// Project a quarter cylinder onto the desk, then continue along its tangent.
const arc = Math.PI / 2;
const bands = [0, arc / 3, 2 * arc / 3, arc];
const direction = forward ? 1 : -1;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function paint(state, progress) {
  state.progress = progress;
  if (!state.leaf) return;
  const { width, height, gripY, dragY, leaf } = state;
  const travel = progress * width;
  // Carry the lifted sheet off the desk before the browser changes pages.
  const exit = Math.max(0, 2 * progress - 1) ** 2 * (state.margin + 8);
  // Pick up a corner first. Let the trailing corner catch up as the sheet lands.
  const bias = 1 - 2 * gripY / height;
  const tilt = bias * (state.dragged ? .4 : .65) + dragY / (width * .24 + travel);
  const slope = clamp(tilt, -1, 1) * (1 - progress) ** 2 * Math.min(1, 1.6 * width / height);
  const nx = direction / Math.hypot(1, slope);
  const ny = -slope * Math.abs(nx);
  const radius = Math.min(width * .092, 104, travel * .43) * (1 - progress ** 3);
  const pivot = gripY + (slope > 0 ? -gripY : height - gripY) * Math.exp(-travel / (width * .085));
  const edgeX = forward ? width : 0;
  const bend = (arc - 1) * radius / (2 * Math.abs(nx));
  const x = edgeX - direction * (travel * (1 + slope ** 2) + bend + exit);
  const fold = nx * x + ny * pivot;
  const span = width + height;
  const top = fold / nx;
  const bottom = (fold - ny * height) / nx;
  const edge = forward ? '100%' : '0%';
  state.beneath.style.clipPath = `polygon(${top}px 0, ${edge} 0, ${edge} 100%, ${bottom}px 100%)`;

  // Use the crease as the local Y axis. The clips are simple rectangles in
  // this frame, so the browser can reuse the printed layers while dragging.
  leaf.style.transform = `matrix(${-nx},${-ny},${-ny},${nx},${x},${pivot})`;
  const light = `matrix(${nx},${ny},${-ny},${nx},${x + ny * span},${pivot - nx * span}) scaleX(${radius / 100})`;
  state.beneath.style.setProperty('--light', light);
  leaf.style.setProperty('--light', light);

  const offsetY = span + ny * x - nx * pivot;
  state.strips.forEach((strip, index) => {
    const a = bands[index], b = bands[index + 1];
    const left = radius * (1 - Math.cos(a));
    const size = b ? radius * (Math.cos(a) - Math.cos(b)) : span;
    const scale = b && radius ? size / (radius * (b - a)) : 1;
    // Adjacent strips overlap slightly to avoid seams at fractional zoom.
    if (b) strip.parentNode.style.width = `${size + 1}px`;
    strip.parentNode.style.transform = `translateX(${left}px)`;
    strip.style.transform = `matrix(${scale * nx},${-ny},${scale * ny},${nx},${-scale * (fold + a * radius)},${offsetY})`;
  });
}

function startTurn(gripY, dragged = false) {
  const state = {
    progress: 0, frame: 0, gripY, dragged, dragY: 0, movedAt: 0, speed: 0,
    width: sheet.offsetWidth, height: sheetHeight, margin: stage.getBoundingClientRect().left,
  };
  activeTurn = state;
  toggle.disabled = true;
  state.ready = fetchFacingPage().then(next => {
    if (activeTurn !== state || !next || reduced.matches) return;
    turn(false, true);
    stage.style.setProperty('--desk-margin', `${state.margin}px`);
    state.beneath = document.createElement('div');
    state.beneath.className = 'turn-under';
    state.beneath.append(visualCopy(next));
    plane.append(state.beneath);
    const moving = document.createElement('div');
    moving.className = 'turning-leaf';
    moving.inert = true;
    moving.setAttribute('aria-hidden', 'true');
    const span = `${state.width + state.height}px`;
    state.beneath.style.setProperty('--span', span);
    moving.style.setProperty('--span', span);
    moving.style.setProperty('--width', `${state.width}px`);
    moving.style.setProperty('--height', `${state.height}px`);
    state.strips = bands.map(() => {
      const strip = document.createElement('div');
      strip.className = 'turn-strip';
      strip.append(visualCopy(sheet));
      const band = document.createElement('div');
      band.className = 'turn-band';
      band.append(strip);
      moving.append(band);
      return strip;
    });
    state.window = document.createElement('div');
    state.window.className = 'turn-window';
    state.window.append(moving);
    plane.append(state.window);
    state.leaf = moving;
    stage.dataset.turning = forward ? 'forward' : 'back';
    stage.setAttribute('aria-busy', 'true');
    paint(state, state.progress);
  });
  return state;
}

function resetTurn() {
  if (activeTurn) {
    cancelAnimationFrame(activeTurn.frame);
    activeTurn.window?.remove();
    activeTurn.beneath?.remove();
    stage.style.removeProperty('--desk-margin');
    activeTurn = null;
  }
  toggle.disabled = false;
  stage.removeAttribute('data-turning');
  stage.removeAttribute('aria-busy');
  stage.removeAttribute('data-dragging');
}

async function settle(state, complete) {
  state.complete = complete;
  if (!complete && !state.leaf) return resetTurn();
  await state.ready;
  if (activeTurn !== state) return;
  const stop = () => complete ? location.assign(destination) : resetTurn();
  if (!state.leaf || reduced.matches) return stop();
  const start = state.progress;
  const end = Number(complete);
  // Carry a quick pull into the release. A paused grip starts from rest.
  const speed = state.dragged && performance.now() - state.movedAt < 90 ? state.speed : 0;
  const velocity = Math.max(0, complete ? speed : -speed);
  const distance = Math.abs(end - start);
  const duration = (complete ? 990 : 620) * Math.sqrt(distance) / (1 + Math.min(.65, velocity * 420));
  if (duration < 16) return stop();
  const momentum = Math.min(2, velocity * duration / distance);
  const since = performance.now();
  function tick(now) {
    const t = clamp((now - since) / duration, 0, 1);
    const eased = t * t * (3 - 2 * t) + momentum * t * (1 - t) ** 2;
    paint(state, start + (end - start) * eased);
    if (t < 1) state.frame = requestAnimationFrame(tick);
    else stop();
  }
  state.frame = requestAnimationFrame(tick);
}

function changePage(event) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || reduced.matches) return;
  event.preventDefault();
  if (activeTurn) return;
  const lower = event.currentTarget.closest('.paper-foot') ||
    (event.currentTarget === grip && event.clientY > stage.getBoundingClientRect().top + sheetHeight / 2);
  settle(startTurn(lower ? sheetHeight : 0), true);
}

for (const link of turnLinks) {
  link.draggable = false;
  link.addEventListener('pointerenter', fetchFacingPage, { once: true });
  link.addEventListener('focus', fetchFacingPage, { once: true });
  link.addEventListener('click', changePage);
}

if (grip) grip.hidden = false;
stage.addEventListener('pointerdown', event => {
  suppressClick = false;
  if (!grip || gesture || activeTurn || position || !event.isPrimary || event.button !== 0 ||
      event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  const handle = event.target.closest('[data-turn]');
  // The margin and photo can also be picked up. Leave the text available for selection.
  if (!handle && (event.pointerType !== 'mouse' || !event.target.matches('.newsprint, .lead-photo img, .inside-aside img'))) return;
  const gripY = clamp(event.clientY - stage.getBoundingClientRect().top, 0, sheetHeight);
  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, gripY };
  fetchFacingPage();
});
stage.addEventListener('dragstart', event => { if (gesture) event.preventDefault(); });

window.addEventListener('pointermove', event => {
  if (gesture?.id !== event.pointerId) return;
  const dx = (gesture.x - event.clientX) * direction;
  if (!gesture.state) {
    if (Math.abs(event.clientY - gesture.y) > Math.max(8, Math.abs(dx))) { gesture = null; return; }
    if (dx < 6) return;
    stage.setPointerCapture(event.pointerId);
    stage.dataset.dragging = '';
    gesture.state = startTurn(gesture.gripY, true);
    suppressClick = true;
  }
  const { state } = gesture;
  state.dragY = event.clientY - gesture.y;
  // The folded edge travels twice as far as the crease.
  const progress = clamp(dx / (2 * state.width), 0, 1);
  const now = performance.now();
  const elapsed = now - state.movedAt;
  state.speed = elapsed < 90 ? (progress - state.progress) / Math.max(8, elapsed) : 0;
  state.movedAt = now;
  paint(state, progress);
});

function release(commitIfFarEnough) {
  if (!gesture) return;
  const { id, state } = gesture;
  gesture = null;
  if (stage.hasPointerCapture(id)) stage.releasePointerCapture(id);
  stage.removeAttribute('data-dragging');
  if (state) settle(state, commitIfFarEnough && state.progress >= .16);
}

window.addEventListener('pointerup', event => {
  if (gesture?.id === event.pointerId) release(true);
});
window.addEventListener('pointercancel', event => {
  if (gesture?.id === event.pointerId) release(false);
});
stage.addEventListener('lostpointercapture', event => {
  if (gesture?.id === event.pointerId && event.target === stage) release(false);
});
window.addEventListener('blur', () => release(false));
function interruptTurn() {
  if (!activeTurn) return;
  const complete = activeTurn.complete;
  release(false);
  resetTurn();
  if (complete) location.assign(destination);
}
window.addEventListener('resize', () => {
  if (activeTurn && (sheet.offsetWidth !== activeTurn.width || sheet.offsetHeight !== activeTurn.height)) interruptTurn();
});
window.addEventListener('keydown', event => { if (event.key === 'Escape') release(false); });
stage.addEventListener('click', event => {
  if (!suppressClick || event.detail === 0) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  suppressClick = false;
}, true);
reduced.addEventListener('change', () => {
  if (reduced.matches) interruptTurn();
});
window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  gesture = null;
  suppressClick = false;
  resetTurn();
});
