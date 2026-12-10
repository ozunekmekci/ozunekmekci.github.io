const format = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 });
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function rangeControl(figure, render) {
  const label = figure.querySelector('label');
  const input = label.querySelector('input');
  const output = label.querySelector('output');
  const update = () => { output.textContent = render(Number(input.value)); };
  label.hidden = false;
  input.addEventListener('input', update);
  update();
  return input;
}

function shop(figure) {
  const row = figure.querySelector('.ledger-row:last-child');
  rangeControl(figure, count => {
    const hours = count / 20;
    row.querySelector('i').style.width = hours / 15 * 100 + '%';
    row.querySelector('b').textContent = format.format(hours) + ' saat';
    return count + ' çivi';
  });
}

function orbit(figure) {
  const ring = figure.querySelector('.orbit-ring');
  const planets = [...ring.querySelectorAll('.planet')];
  const run = figure.querySelector('[data-run]');
  let animations = [];
  function stop() {
    planets.forEach(planet => planet.getAnimations().forEach(animation => animation.cancel()));
    animations = [];
    run.textContent = 'Hareketi izle';
  }
  rangeControl(figure, distance => {
    stop();
    ring.style.width = (3.1 * distance) + 'rem';
    figure.querySelector('[data-first]').textContent = format.format(distance) + ' birim';
    figure.querySelector('[data-second]').textContent = format.format(distance ** 1.5) + ' birim';
    return format.format(distance) + ' kat';
  });
  function motionPreference() {
    stop();
    run.hidden = reducedMotion.matches;
  }
  reducedMotion.addEventListener('change', motionPreference);
  motionPreference();
  run.addEventListener('click', () => {
    if (animations.length) return stop();
    stop();
    const distance = Number(figure.querySelector('input').value);
    const duration = 1800 * distance ** 1.5;
    animations = planets.map((planet, i) => {
      const turns = i === 0 ? Math.sqrt(distance) : 1;
      return planet.animate([{ transform: 'rotate(0turn)' }, { transform: `rotate(${turns}turn)` }],
        { duration, easing: 'linear', fill: 'forwards' });
    });
    run.textContent = 'Durdur';
    animations[1].onfinish = () => { animations = []; run.textContent = 'Yeniden izle'; };
  });
}

function leaf(figure) {
  const squares = [...figure.querySelectorAll('.leaf-matrix i')];
  const answer = figure.querySelector('.leaf-answer');
  const button = figure.querySelector('[data-reveal]');
  function paint(count, revealed) {
    squares.forEach((square, i) => {
      square.classList.toggle('marked', i < count);
      square.classList.toggle('observed', revealed && i < 38);
    });
  }
  const input = rangeControl(figure, guess => {
    paint(guess, false);
    answer.textContent = '';
    button.hidden = false;
    return guess + ' / 121';
  });
  button.addEventListener('click', () => {
    paint(Number(input.value), true);
    answer.textContent = `Tahminin ${input.value}. Araştırmada 121 fotoğraftan 38’i doğru tanındı (%31,40). Koyu yeşil kareler doğru sayısını gösteriyor.`;
  });
}

function cases(figure) {
  for (const file of figure.querySelectorAll('.case-file')) {
    const choices = file.querySelector('.case-choices');
    const evidence = file.querySelector('.case-evidence');
    evidence.hidden = true;
    choices.hidden = false;
    for (const button of choices.children) button.addEventListener('click', () => {
      for (const option of choices.children) option.setAttribute('aria-pressed', String(option === button));
      evidence.hidden = false;
    });
  }
}

for (const figure of document.querySelectorAll('[data-lab]')) {
  ({ shop, orbit, leaf, case: cases })[figure.dataset.lab](figure);
}
