// The readable edition is plain HTML. A temporary copy supplies the moving face.
const stage = document.querySelector('.paper-stage');
let sheet = document.getElementById('gazete');
const plane = stage.querySelector('.paper-plane');
const leaf = stage.querySelector('.paper-leaf');
const cover = leaf.querySelector('.leaf-cover');
const shadow = document.createElement('div');
shadow.className = 'fold-shadow';
plane.insertBefore(shadow, leaf);
const toggle = document.querySelector('[data-fold]');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let position = 0;
let target = 0;
let frame;
let sheetHeight = sheet.offsetHeight;
let panels = [];

// The strips follow the same print on both sides, measured from the crease.
// Build them only while the sheet is moving. At rest the text is a single layer.
function prepareFold() {
  panels = Array.from({ length: 10 }, () => {
    const panel = document.createElement('div');
    panel.className = 'fold-panel';
    for (const [side, source] of [['inside', sheet], ['outside', cover]]) {
      const face = document.createElement('div');
      face.className = 'fold-' + side;
      face.append(visualCopy(source));
      panel.append(face);
    }
    leaf.append(panel);
    return panel;
  });
  sizeFold();
}

function sizeFold() {
  const half = sheetHeight / 2;
  const length = half / panels.length;
  panels.forEach((panel, i) => {
    // Slight overlap keeps rounded subpixels from opening a hairline crack.
    const height = length + (i === panels.length - 1 ? 0 : 2);
    panel.style.height = height + 'px';
    panel.firstChild.firstChild.style.bottom = (i * length + height - half) + 'px';
    panel.lastChild.firstChild.style.height = half + 'px';
    panel.lastChild.firstChild.style.bottom = -i * length + 'px';
  });
}

function bendFold(progress) {
  const angle = Math.PI * progress;
  const lift = Math.sin(angle);
  const length = sheetHeight / (2 * panels.length);
  let y = 0, z = 0;
  // The free edge lifts first. As the paper drops, the bend travels outwards
  // and the last few centimetres trail behind the rest of the sheet.
  const curl = lift * (1.65 - 2.9 * Math.exp(-((progress / .28) ** 2)));
  const shade = u => .31 * (1 - Math.abs(Math.cos(angle + curl * (.5 - u))));
  panels.forEach((panel, i) => {
    const u = (i + .5) / panels.length;
    const tilt = angle + curl * (.5 - u);
    panel.style.transform = `translate3d(0,${y}px,${z}px) rotateX(${tilt}rad)`;
    const a = shade(i / panels.length);
    const b = shade((i + 1) / panels.length);
    panel.style.setProperty('--start', a);
    panel.style.setProperty('--end', b);
    y += length * Math.cos(tilt);
    z += length * Math.sin(tilt);
  });
  // The penumbra widens as the edge lifts away from the desk.
  shadow.style.transform = `translateX(${z * .055}px) scaleY(${(y + z * .18) * 2 / sheetHeight})`;
  shadow.style.filter = `blur(${Math.round(3 + z * .045)}px)`;
  shadow.style.opacity = .52 + lift * .38;
}

function draw(progress) {
  position = progress;
  const moving = progress > 0 && progress < 1;
  const scale = 1 - .12 * progress - .065 * Math.sin(Math.PI * progress);
  stage.style.height = progress ? `${sheetHeight * (1 - progress * .5) * scale}px` : '';
  plane.style.transform = progress ? `rotate(calc(var(--rest) - ${1.65 * progress}deg)) scale(${scale})` : '';
  stage.toggleAttribute('data-folding', progress > 0);
  stage.toggleAttribute('data-closed', progress === 1);
  leaf.hidden = progress === 0;
  sheet.inert = progress > 0;
  if (progress) sheet.setAttribute('aria-hidden', 'true');
  else sheet.removeAttribute('aria-hidden');
  if (moving) {
    if (!panels.length) prepareFold();
    bendFold(progress);
  } else if (panels.length) {
    leaf.replaceChildren(cover);
    panels = [];
    shadow.removeAttribute('style');
  }
}

function turn(closed, immediate = false) {
  cancelAnimationFrame(frame);
  target = Number(closed);
  toggle.textContent = closed ? 'Gazeteyi aç' : 'Gazeteyi katla';
  toggle.setAttribute('aria-expanded', String(!closed));
  if (reduced.matches || immediate || position === target) return draw(target);
  const start = position;
  const since = performance.now();
  const duration = 1320 * Math.abs(target - start);
  function tick(now) {
    const t = Math.max(0, Math.min(1, (now - since) / duration));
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
const sizeObserver = new ResizeObserver(() => {
  sheetHeight = sheet.offsetHeight;
  if (panels.length) sizeFold();
  if (position) draw(position);
});
sizeObserver.observe(sheet);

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

// Each URL works on its own. The other face ships in an inert template so
// even the first turn works offline, including when entering on page two.
const facing = stage.querySelector('template[data-facing-title]');
const grip = stage.querySelector('[data-grip]');
const deskLink = document.querySelector('.desk-bar > a');
const archive = document.querySelector('.press-archive');
const description = document.querySelector('meta[name="description"]');
let forward = stage.dataset.folio === '1';
let activeTurn;
let gesture;
let suppressClick = false;

function showFacingPage(push) {
  turn(false, true);
  if (push) history.pushState(null, '', grip.href);
  const next = facing.content.firstElementChild;
  sizeObserver.unobserve(sheet);
  sheet.replaceWith(next);
  facing.content.append(sheet);
  sheet = next;
  forward = !forward;
  stage.dataset.folio = forward ? '1' : '2';
  [document.title, facing.dataset.facingTitle] = [facing.dataset.facingTitle, document.title];
  [description.content, facing.dataset.description] = [facing.dataset.description, description.content];
  grip.href = sheet.querySelector('[data-turn]').href;
  grip.title = forward ? 'İkinci sayfa için sola sürükle' : 'Birinci sayfa için sağa sürükle';
  if (forward) deskLink.setAttribute('aria-current', 'page');
  else deskLink.removeAttribute('aria-current');
  if (archive) archive.hidden = !forward;
  sheetHeight = sheet.offsetHeight;
  sizeObserver.observe(sheet);
  if (push) {
    sheet.querySelector('h1').focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: reduced.matches ? 'instant' : 'smooth' });
  }
}

window.addEventListener('popstate', () => {
  if (!facing) return;
  release(false);
  resetTurn();
  const front = location.pathname.replace(/index\.html$/, '') === deskLink.pathname;
  if (front !== forward) showFacingPage(false);
});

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
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function paint(state, progress) {
  state.progress = progress;
  if (!state.leaf) return;
  const { width, height, gripY, dragY, leaf } = state;
  const direction = forward ? 1 : -1;
  const travel = progress * width;
  // Carry the lifted sheet off the desk before exposing the live links.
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
  if (reduced.matches) return state;
  const next = facing.content.firstElementChild;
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

function settle(state, complete) {
  state.complete = complete;
  const stop = () => {
    resetTurn();
    if (complete) showFacingPage(true);
  };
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
  const link = event.target.closest('[data-turn], .desk-bar > a');
  if (!link || !facing || event.defaultPrevented || event.button !== 0 ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (activeTurn) return;
  if (link === deskLink && forward) {
    turn(false);
    window.scrollTo({ top: 0, behavior: reduced.matches ? 'instant' : 'smooth' });
    return;
  }
  const lower = link.closest('.paper-foot') ||
    (link === grip && event.clientY > stage.getBoundingClientRect().top + sheetHeight / 2);
  settle(startTurn(lower ? sheetHeight : 0), true);
}

if (grip && facing) {
  grip.hidden = false;
  stage.addEventListener('click', changePage);
  deskLink.addEventListener('click', changePage);
}
stage.addEventListener('pointerdown', event => {
  suppressClick = false;
  if (!grip || gesture || activeTurn || position || !event.isPrimary || event.button !== 0 ||
      event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  const handle = event.target.closest('[data-turn]');
  // The margin and photo can also be picked up. Leave the text available for selection.
  if (!handle && (event.pointerType !== 'mouse' || !event.target.matches('.newsprint, .lead-photo img, .inside-aside img'))) return;
  const gripY = clamp(event.clientY - stage.getBoundingClientRect().top, 0, sheetHeight);
  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, gripY };
});
stage.addEventListener('dragstart', event => { if (gesture) event.preventDefault(); });

window.addEventListener('pointermove', event => {
  if (gesture?.id !== event.pointerId) return;
  const dx = (gesture.x - event.clientX) * (forward ? 1 : -1);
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
  if (complete) showFacingPage(true);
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
