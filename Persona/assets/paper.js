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

function paint(state, progress) {
  state.progress = progress;
  if (!state.leaf) return;
  // Account for perspective so the projected outer edge follows the pointer.
  const visibleWidth = forward ? 1 - progress : progress;
  const offset = state.depthRatio * (visibleWidth - 1);
  const angle = Math.atan(offset) + Math.acos(visibleWidth / Math.hypot(1, offset));
  const lift = Math.sin(angle);
  state.leaf.style.transform = `rotateY(${-angle}rad) skewY(${-1.8 * lift}deg)`;
  state.leaf.style.setProperty('--leaf-shade', .65 * lift);
}

function startTurn(scrollToTop) {
  const perspective = parseFloat(getComputedStyle(stage).perspective);
  const depthRatio = Number.isFinite(perspective) ? sheet.offsetWidth / perspective : 0;
  const state = { progress: 0, leaf: null, frame: 0, depthRatio };
  activeTurn = state;
  toggle.disabled = true;
  state.ready = fetchFacingPage().then(next => {
    if (activeTurn !== state || !next || reduced.matches) return;
    turn(false, true);
    if (scrollToTop && stage.getBoundingClientRect().top < -80) {
      stage.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
    const moving = document.createElement('div');
    moving.className = 'turning-leaf';
    moving.inert = true;
    moving.setAttribute('aria-hidden', 'true');
    const face = visualCopy(forward ? sheet : next);
    face.classList.add('turn-face');
    moving.append(face);
    if (forward) {
      state.beneath = visualCopy(next);
      state.beneath.classList.add('turn-under');
      plane.append(state.beneath);
    }
    plane.append(moving);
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
    activeTurn.leaf?.remove();
    activeTurn.beneath?.remove();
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
  const duration = 850 * Math.abs(end - start);
  if (duration < 16) return stop();
  const since = performance.now();
  function tick(now) {
    const t = Math.min(1, (now - since) / duration);
    paint(state, start + (end - start) * ((1 - Math.cos(t * Math.PI)) / 2));
    if (t < 1) state.frame = requestAnimationFrame(tick);
    else stop();
  }
  state.frame = requestAnimationFrame(tick);
}

function changePage(event) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || reduced.matches) return;
  event.preventDefault();
  if (!activeTurn) settle(startTurn(true), true);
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
  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, width: sheet.offsetWidth };
  fetchFacingPage();
});
stage.addEventListener('dragstart', event => { if (gesture) event.preventDefault(); });

window.addEventListener('pointermove', event => {
  if (gesture?.id !== event.pointerId) return;
  const dx = (event.clientX - gesture.x) * (forward ? -1 : 1);
  if (!gesture.state) {
    if (Math.abs(event.clientY - gesture.y) > Math.max(8, Math.abs(dx))) { gesture = null; return; }
    if (dx < 6) return;
    stage.setPointerCapture(event.pointerId);
    stage.dataset.dragging = '';
    gesture.state = startTurn(false);
    suppressClick = true;
  }
  paint(gesture.state, Math.min(1, Math.max(0, dx / gesture.width)));
});

function release(commitIfFarEnough) {
  if (!gesture) return;
  const { id, state } = gesture;
  gesture = null;
  if (stage.hasPointerCapture(id)) stage.releasePointerCapture(id);
  stage.removeAttribute('data-dragging');
  if (state) settle(state, commitIfFarEnough && state.progress >= .32);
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
window.addEventListener('keydown', event => { if (event.key === 'Escape') release(false); });
stage.addEventListener('click', event => {
  if (!suppressClick || event.detail === 0) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  suppressClick = false;
}, true);
reduced.addEventListener('change', () => {
  if (!reduced.matches || !activeTurn) return;
  const complete = activeTurn.complete;
  release(false);
  resetTurn();
  if (complete) location.assign(destination);
});
window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  gesture = null;
  suppressClick = false;
  resetTurn();
});
