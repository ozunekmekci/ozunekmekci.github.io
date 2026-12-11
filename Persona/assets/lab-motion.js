import { animate, stagger } from './anime-4.2.2.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const effects = new Map();

// Repeated input replaces a running transition. Never queue old results.
function effect(key, targets, options) {
  effects.get(key)?.cancel();
  effects.delete(key);
  if (reduced.matches) return;
  effects.set(key, animate(targets, {
    duration: 320, ease: 'outCubic', ...options,
    onComplete: () => effects.delete(key),
  }));
}

reduced.addEventListener('change', () => {
  if (reduced.matches) for (const animation of [...effects.values()]) animation.complete();
});

export function reveal(items) {
  if (!items.length) return;
  effect(items[0], items, {
    opacity: [.35, 1], translateY: [5, 0],
    delay: stagger(Math.min(25, 320 / items.length)),
  });
}

// Use one clock for the animation, manual scrubbing and numerical outputs.
export function playback(button, slider, draw, duration) {
  let animation;
  const clock = { t: slider.valueAsNumber / 100 };
  function stop() {
    animation?.cancel();
    animation = null;
    button.textContent = clock.t === 1 ? 'Yeniden oynat' : clock.t ? 'Sürdür' : 'Oynat';
  }
  function render() {
    slider.value = clock.t * 100;
    draw(clock.t);
  }
  function seek(t) {
    clock.t = t;
    stop();
    render();
  }
  slider.addEventListener('input', () => seek(slider.valueAsNumber / 100));
  button.addEventListener('click', () => {
    if (animation) return stop();
    if (clock.t >= 1) seek(0);
    button.textContent = 'Duraklat';
    animation = animate(clock, {
      t: 1, ease: 'linear', duration: duration() * (1 - clock.t),
      onUpdate: render, onComplete: () => seek(1),
    });
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  const preference = () => {
    button.hidden = reduced.matches;
    stop();
  };
  reduced.addEventListener('change', preference);
  preference();
  seek(clock.t);
  return seek;
}
