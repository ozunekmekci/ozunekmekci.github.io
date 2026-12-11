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

const waterData = {
  median: {
    label: 'Ortanca sorgu', energy: 0.33, direct: 0.002, with: 0.91, without: 0.55, co2: 0.15,
    note: 'Tipik tek bir sorgu. ABD şebekesinde konum bazlı emisyon 0,15 g CO₂e.',
  },
  p90: {
    label: '90. yüzdelik', energy: 2.7, direct: 1.0, with: 11, without: 4.9, co2: 1.5,
    note: 'Sorguların yüzde 90’ı bu düzeyin altında. ABD şebekesinde emisyon 1,5 g CO₂e.',
  },
  mean: {
    label: 'Ortalama sorgu', energy: 2.9, direct: 0.97, with: 11, without: 5.7, co2: 1.5,
    note: 'Uzun kodlama ve çok adımlı sorgular ortalamayı 90. yüzdeliğin bile üstüne çekiyor. Emisyon 1,5 g CO₂e.',
  },
};

function formatMl(value) {
  if (value >= 1000) return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(value / 1000) + ' L';
  const digits = value < 0.1 ? 3 : value < 10 ? 2 : 1;
  return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: digits }).format(value) + ' mL';
}

function water(figure) {
  let stat = 'median';
  let hydro = 'with';
  const statGroup = figure.querySelector('[data-stat-group]');
  const hydroGroup = figure.querySelector('[data-hydro-group]');
  const note = figure.querySelector('.water-note');
  const daily = figure.querySelector('.water-daily');
  const rows = {
    energy: figure.querySelector('[data-metric="energy"]'),
    direct: figure.querySelector('[data-metric="direct"]'),
    indirect: figure.querySelector('[data-metric="indirect"]'),
  };
  statGroup.hidden = false;
  hydroGroup.hidden = false;
  daily.hidden = false;

  const paintRow = (row, ratio, text) => {
    row.querySelector('i').style.width = Math.min(100, ratio * 100) + '%';
    row.querySelector('b').textContent = text;
  };

  let count = 10;
  function render() {
    const entry = waterData[stat];
    const indirect = entry[hydro];
    paintRow(rows.energy, entry.energy / 2.9, format.format(entry.energy) + ' Wh');
    paintRow(rows.direct, entry.direct / 11, formatMl(entry.direct));
    paintRow(rows.indirect, indirect / 11, formatMl(indirect));
    note.textContent = `${entry.label}: ${entry.note}`;
    const totalWh = entry.energy * count;
    const totalDirect = entry.direct * count;
    const totalIndirect = indirect * count;
    const totalCo2 = entry.co2 * count;
    daily.textContent = `Günde ${count} sorgu: ${format.format(totalWh)} Wh elektrik · ${formatMl(totalDirect)} tesis suyu · ${formatMl(totalIndirect)} şebeke suyu · ${format.format(totalCo2)} g CO₂e.`;
  }

  for (const button of statGroup.children) button.addEventListener('click', () => {
    stat = button.dataset.stat;
    for (const option of statGroup.children) option.setAttribute('aria-pressed', String(option === button));
    render();
  });
  for (const button of hydroGroup.children) button.addEventListener('click', () => {
    hydro = button.dataset.hydro;
    for (const option of hydroGroup.children) option.setAttribute('aria-pressed', String(option === button));
    render();
  });
  rangeControl(figure, value => {
    count = value;
    render();
    return value + ' sorgu';
  });
}

const petProfiles = {
  safety: {
    local: { mw: 80, noise: 20, noiseLabel: 'Düşük', note: 'Düşük güçlü sensörler nöbet tutar; kamera yalnızca ocak sesi ya da ani değişimde uyanır. Günlerce şarj aramaz.' },
    cloud: { mw: 250, noise: 25, noiseLabel: 'Düşük', note: 'Tehlike kontrolü için bile sürekli bağlantı ayakta tutulur. Pil ömrü cihaz içi nöbete göre üçe düşer.' },
  },
  coach: {
    local: { mw: 350, noise: 55, noiseLabel: 'Orta', note: 'Mutfak ve ütü sırasında yerel görsel model aralıklarla devreye girer. Buhar ve gölge arttığında susmayı bilmesi gerekir.' },
    cloud: { mw: 750, noise: 60, noiseLabel: 'Orta', note: 'Görüntü kareleri buluta taşındıkça hem radyo hem gecikme büyür; fare boyutunda gövde bile bir günde şarj ister.' },
  },
  memory: {
    local: { mw: 600, noise: 80, noiseLabel: 'Yüksek', note: '7/24 bağlam ve sohbet dizini yerel bellekte kalır; pil bir günü aşar ama sürekli araya girme riski yükselir.' },
    cloud: { mw: 1400, noise: 85, noiseLabel: 'Yüksek', note: 'Sürekli ses ve görüntü akışı ince bir gözlükte pili iki saatte eritir; üstelik tüm ev ve sohbet buluta akar.' },
  },
};

function formFactor(wh) {
  if (wh <= 5) return 'ince gözlük';
  if (wh <= 10) return 'kolye / yaka iğnesi';
  if (wh <= 16) return 'fare boyutu';
  return 'küçük matara boyutu';
}

function formatDuration(hours) {
  if (hours >= 48) return format.format(hours / 24) + ' gün';
  return format.format(hours) + ' saat';
}

function pet(figure) {
  let compute = 'local';
  let mode = 'safety';
  let wh = 15;
  const computeGroup = figure.querySelector('[data-compute-group]');
  const modeGroup = figure.querySelector('[data-mode-group]');
  const note = figure.querySelector('.pet-note');
  const privacy = figure.querySelector('.pet-privacy');
  const rows = {
    battery: figure.querySelector('[data-metric="battery"]'),
    power: figure.querySelector('[data-metric="power"]'),
    noise: figure.querySelector('[data-metric="noise"]'),
  };
  computeGroup.hidden = false;
  modeGroup.hidden = false;

  const paintRow = (row, ratio, text) => {
    row.querySelector('i').style.width = Math.min(100, Math.max(2, ratio * 100)) + '%';
    row.querySelector('b').textContent = text;
  };

  function render() {
    const entry = petProfiles[mode][compute];
    const hours = (wh * 1000) / entry.mw;
    paintRow(rows.battery, hours / 240, formatDuration(hours));
    paintRow(rows.power, entry.mw / 1400, entry.mw + ' mW');
    paintRow(rows.noise, entry.noise / 100, entry.noiseLabel);
    note.textContent = entry.note;
    privacy.textContent = compute === 'local'
      ? 'Mahremiyet ve sahiplik: Hafıza yalnızca cihazda kalır; şirket sunucusu kapansa da pet çalışmaya devam eder.'
      : 'Mahremiyet ve sahiplik: Kayıtlar dış sunucuya gider; odadaki arkadaşının sohbeti de buluta taşınır ve servis kapanınca pet susar.';
  }

  for (const button of computeGroup.children) button.addEventListener('click', () => {
    compute = button.dataset.compute;
    for (const option of computeGroup.children) option.setAttribute('aria-pressed', String(option === button));
    render();
  });
  for (const button of modeGroup.children) button.addEventListener('click', () => {
    mode = button.dataset.mode;
    for (const option of modeGroup.children) option.setAttribute('aria-pressed', String(option === button));
    render();
  });
  rangeControl(figure, value => {
    wh = value;
    render();
    return `${value} Wh · ${formFactor(value)}`;
  });
}

for (const figure of document.querySelectorAll('[data-lab]')) {
  ({ shop, orbit, leaf, case: cases, water, pet })[figure.dataset.lab](figure);
}
