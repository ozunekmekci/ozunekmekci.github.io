import { growth, obscuredLight } from './lab-models.js';
import { playback, reveal } from './lab-motion.js';
import { canvasSurface, line, dot } from './canvas.js';

const article = document.querySelector('.osai-article');
const element = id => article.querySelector('#' + id);
const number = id => element(id).valueAsNumber;
const format = (value, digits = 1) => value.toLocaleString('tr-TR', { maximumFractionDigits: digits });
const show = (id, value) => { element(id).textContent = value; };
const bar = (id, percent) => { element(id).style.width = percent + '%'; };

function bind(ids, update) {
  const refresh = () => {
    update();
    for (const id of ids) {
      const input = element(id);
      input.setAttribute('aria-valuetext', input.closest('.control').querySelector('output').textContent);
    }
  };
  for (const id of ids) element(id).addEventListener('input', refresh);
  refresh();
}

function drawGrowth(doubling, exponent) {
  const svg = element('growthGraph');
  svg.removeAttribute('hidden');
  const width = Math.max(240, svg.clientWidth || 530);
  svg.setAttribute('viewBox', `0 0 ${width} 240`);
  const left = 37;
  const right = width - 23;
  const top = 12;
  const bottom = 209;
  const max = Math.max(5, Math.ceil((20 / doubling) ** exponent));
  const x = year => left + (right - left) * year / 20;
  const y = value => bottom - (bottom - top) * value / max;
  const points = Array.from({ length: 101 }, (_, i) => growth(i / 5, doubling, exponent));
  let markup = '';
  for (let step = 0; step <= 5; step++) {
    const value = step * max / 5;
    const row = y(value);
    markup += `<line class="chart-grid" x1="${left}" x2="${right}" y1="${row}" y2="${row}"/>`;
    markup += `<text x="${left - 7}" y="${row + 4}" font-size="12" text-anchor="end">${format(value)}</text>`;
  }
  for (let year = 0; year <= 20; year += 5) {
    markup += `<text x="${x(year)}" y="232" font-size="12" text-anchor="middle">${year} yıl</text>`;
  }
  for (let i = 0; i < 3; i++) {
    const path = points.map((point, step) =>
      `${step ? 'L' : 'M'}${x(step / 5).toFixed(1)} ${y(point[i]).toFixed(1)}`);
    const dash = i === 2 && exponent === 1 ? 'stroke-dasharray="5 6"' : '';
    markup += `<path class="series-${i + 1}" d="${path.join(' ')}" ${dash} fill="none" stroke-width="2.6"/>
      <circle class="series-${i + 1}" cx="${right}" cy="${y(points.at(-1)[i])}" r="4"/>`;
  }
  svg.innerHTML = markup;
}

bind(['life'], () => {
  const life = number('life');
  show('lifeLabel', life + ' yıl');
  show('lifeSeconds', format(365 * 86400 * life / 13.8e9, 3) + ' sn');
});

bind(['addHealthy'], () => {
  const years = number('addHealthy');
  show('addHealthyLabel', format(years) + ' yıl');
  show('haleNew', format(62.8 + years) + ' yıl');
  bar('healthyBar', 100 * (62.8 + years) / 73.3);
  show('healthGap', `Toplam ömürle aradaki fark ${format(10.5 - years)} yıl.`);
});

bind(['double', 'pow'], () => {
  const doubling = number('double');
  const exponent = number('pow');
  show('doubleLabel', doubling + ' yıl');
  show('pLabel', format(exponent));
  const indices = growth(20, doubling, exponent);
  ['linearOut', 'expOut', 'superOut'].forEach((id, i) => {
    const value = 2 ** indices[i];
    const label = value >= 1e6
      ? value.toLocaleString('tr-TR', { notation: 'scientific', maximumFractionDigits: 2 })
      : format(value, 2);
    show(id, label + '×');
  });
  drawGrowth(doubling, exponent);
});
new ResizeObserver(() => drawGrowth(number('double'), number('pow'))).observe(element('growthGraph'));

bind(['matrix'], () => {
  const steps = number('matrix');
  const size = 2 ** steps;
  const classic = 8 ** steps;
  const strassen = 7 ** steps;
  show('matrixLabel', `${size} × ${size}`);
  show('classicLabel', format(classic, 0));
  show('strassenLabel', format(strassen, 0));
  show('matrixSaving', '%' + format((1 - strassen / classic) * 100) + ' daha az skaler çarpma');
  element('matrixBar').style.setProperty('--amount', `${100 * strassen / classic}%`);
});

bind(['gpu', 'share'], () => {
  const gpu = number('gpu');
  const share = number('share');
  const shared = gpu * share / 100;
  show('gpuLabel', format(gpu, 0));
  show('shareLabel', '%' + share);
  show('gpuShared', format(shared, 0));
  show('gpuHours', format(shared * 8760 / 1e6) + ' M');
});

bind(['demand', 'save'], () => {
  const demand = number('demand');
  const savings = number('save');
  const energy = 485 * demand * (1 - savings / 100);
  show('demandLabel', format(demand) + '×');
  show('saveLabel', '%' + savings);
  show('energyOut', format(energy, 0) + ' TWh');
  bar('energyBar', energy / 2000 * 100);
  const delta = (energy / 485 - 1) * 100;
  const change = Math.abs(delta) < .001 ? '2025 tüketimiyle aynı düzeyde' :
    `2025 tüketiminin %${format(Math.abs(delta))} ${delta > 0 ? 'üstünde' : 'altında'}`;
  show('energyDelta', change + '. İşaret 485 TWh düzeyini gösterir.');
});

const chipStages = [
  ['RTL / Verilog', 'Çipin mantıksal davranışının kaynak kodu. Tek başına fiziksel çipin yerleşimini açıklamaz.'],
  ['Sentez / netlist', 'Yosys gibi araçlarla üretilen mantık kapıları ve bağlantı listesi. Hücre kitaplığına bağlı olabilir.'],
  ['DEF yerleşim', 'Kapıların ve metal bağlantıların fiziksel yerleşim koordinatları.'],
  ['GDSII geometrisi', 'Üretimde kullanılacak katman şekilleri ve poligonlar. Fiziksel denetim için güçlü bir referans.'],
  ['PDK ve doğrulama', 'Süreç kısıtları, DRC kuralları, modeller ve tekrarlanabilir akış. Ticari fablarda çoğu kez kapalı.'],
  ['Üretim ve fiziksel denetim', 'MPW/fab üretimi, test kayıtları ve bağımsız silikon incelemesi. Kaynağın açıklığı tek başına güvenlik garantisi değildir.'],
];

const chipScene = article.querySelector('[data-chip-scene]');
const chipLayers = [...chipScene.querySelectorAll('.chip-layer')];
// Each plane carries a different trace pattern. The selected plane stays
// visible from directly above, even when lower layers are selected.
chipLayers.forEach((layer, level) => {
  const paths = Array.from({ length: 8 }, (_, i) => {
    const x = 10 + 11 * i;
    const y = 8 + (i * 7 + level * 3) % 11;
    const end = 32 + i * 5;
    return `<path d="M${x} 0 V${y} L${end} 26 V32"/><circle cx="${end}" cy="32" r="1.3"/>`;
  }).join('');
  layer.innerHTML = `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width=".75">
    ${[0,90,180,270].map(angle => `<g transform="rotate(${angle} 50 50)">${paths}</g>`).join('')}
    <rect x="35" y="35" width="30" height="30" rx="2"/>
    <text x="50" y="55" text-anchor="middle" stroke="none" fill="currentColor" font-size="14">0${level + 1}</text></svg>`;
});
const chipView = article.querySelector('[data-chip-view]');
chipView.hidden = false;
chipView.addEventListener('click', () => {
  const topView = chipScene.classList.toggle('is-top-view');
  chipView.setAttribute('aria-pressed', topView);
});

bind(['chipStage'], () => {
  const stage = number('chipStage');
  const [title, description] = chipStages[stage - 1];
  show('chipStageLabel', `${stage} / ${chipStages.length}`);
  show('chipStageTitle', title);
  show('chipStageDesc', description);
  chipLayers.forEach((layer, index) => {
    layer.classList.toggle('is-active', index === stage - 1);
  });
});

bind(['mpwCost', 'mpwCount', 'mpwExtra'], () => {
  const fixed = number('mpwCost');
  const count = number('mpwCount');
  const extra = number('mpwExtra');
  const solo = fixed + extra;
  const shared = fixed / count + extra;
  show('mpwCostLabel', format(fixed, 0) + ' USD');
  show('mpwCountLabel', count + ' tasarım');
  show('mpwExtraLabel', format(extra, 0) + ' USD');
  show('mpwSolo', format(solo, 0) + ' $');
  show('mpwShare', format(shared, 0) + ' $');
  bar('mpwBar', shared / solo * 100);
  show('mpwSaving', `Tasarım başına tasarruf ${format(solo - shared, 0)} USD.`);
});

const capacityLabels = { hypotheses: 'Hipotez üretimi', lab: 'Deney kapasitesi', verify: 'Doğrulama' };
const capacityRows = [...element('scienceThroughput').children];
bind(Object.keys(capacityLabels), () => {
  const values = capacityRows.map(row => number(row.dataset.stage));
  const throughput = Math.min(...values);
  const max = Number(element('hypotheses').max);
  const bottlenecks = [];
  for (const [index, row] of capacityRows.entries()) {
    const stage = row.dataset.stage;
    const value = values[index];
    show(stage + 'Label', value);
    row.querySelector('strong').textContent = value;
    row.style.setProperty('--amount', `${100 * value / max}%`);
    row.classList.toggle('is-bottleneck', value === throughput);
    if (value === throughput) bottlenecks.push(capacityLabels[stage]);
  }
  show('throughput', throughput);
  show('bottleneck', bottlenecks.join(' / '));
});

bind(['teams', 'teamHours', 'infrastructure', 'reclaim'], () => {
  const teams = number('teams');
  const hours = number('teamHours');
  const infrastructure = number('infrastructure');
  const reclaim = number('reclaim');
  const saved = teams * hours * (infrastructure / 100) * (reclaim / 100);
  show('teamsLabel', teams);
  show('teamHoursLabel', format(hours, 0) + ' saat');
  show('infrastructureLabel', '%' + infrastructure);
  show('reclaimLabel', '%' + reclaim);
  show('savedHours', format(saved, 0));
  show('savedYears', format(saved / 2000));
  bar('savedBar', infrastructure * reclaim / 100);
  show('savedShare', `Toplam çalışma süresinin %${format(infrastructure * reclaim / 100, 2)} kadarı geri kazanılıyor.`);
});

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      reveal([...entry.target.querySelectorAll('.osai-bars > div, .statrow > div, .chip-layer svg, .graph path')]);
      observer.unobserve(entry.target);
    }
  }, { threshold: .1 });
  for (const widget of article.querySelectorAll('.osai-widget, .osai-energy')) observer.observe(widget);
}

const transitCanvas = element('transitScene');
const transitSlider = element('transitTime');
const transitButton = element('transitPlay');
const transitSurface = canvasSurface(transitCanvas);
const planetSize = element('planetSize');
let transitTime = 0;
let planetRatio;
let samples;

function describeTransit() {
  const decrease = obscuredLight(transitTime, planetRatio) * 100;
  const message = decrease < .005
    ? 'Görünen ışık başlangıç düzeyinde.'
    : `Görünen ışık %${format(decrease, 2)} azaldı.`;
  show('transitStatus', `Geçişin %${format(transitTime * 100, 0)} kadarı tamamlandı. ${message}`);
  transitSlider.setAttribute('aria-valuetext', `%${format(transitTime * 100)} · ${message}`);
}

function drawTransit() {
  const surface = transitSurface();
  if (!surface) return;
  const { context, width, height } = surface;
  const time = transitTime;
  const left = 35;
  const right = width - 35;
  const centerX = (left + right) / 2;
  const centerY = height * .335;
  const radius = (right - left) * .15;
  const skyRadius = radius * planetRatio;
  const gridTop = height * .68;
  const gridBottom = height - 24;
  const x = value => left + value * (right - left);
  const y = loss => gridTop + loss / .09 * (gridBottom - gridTop);
  const currentY = y(obscuredLight(time, planetRatio));

  for (let index = 0; index < 28; index++) {
    const starX = ((index * 149 + 39) % 311) / 311 * width;
    const starY = ((index * 61 + 17) % 137) / 137 * (gridTop - 15) + 6;
    dot(context, starX, starY, index % 6 === 0 ? 1.3 : .62, '#c8d9dd65');
  }

  context.setLineDash([3, 5]);
  line(context, [[left, centerY], [right, centerY]], '#78918b80');
  context.setLineDash([]);

  const glow = context.createRadialGradient(centerX, centerY, radius * .55, centerX, centerY, radius * 1.55);
  glow.addColorStop(0, '#e1ae6c52');
  glow.addColorStop(1, '#e1ae6c00');
  dot(context, centerX, centerY, radius * 1.55, glow);
  const star = context.createRadialGradient(centerX - radius * .27, centerY - radius * .34, 1, centerX, centerY, radius);
  star.addColorStop(0, '#fff1bf');
  star.addColorStop(.72, '#e9b976');
  star.addColorStop(1, '#d08852');
  dot(context, centerX, centerY, radius, star);
  dot(context, x(time), centerY, skyRadius + .9, '#d0cbbc');
  dot(context, x(time), centerY, skyRadius, '#1d2925');


  line(context, [[left, gridTop], [left, gridBottom], [right, gridBottom]], '#8b9e958c');
  line(context, samples.map((loss, i) => [x(i / 300), y(loss)]), '#edbd86', 2);
  line(context, [[x(time), gridTop], [x(time), gridBottom]], '#d6e5dc5c');
  dot(context, x(time), currentY, 3.5, '#fff2c9');

  context.fillStyle = '#d8dfd5';
  context.font = '12px Manrope, sans-serif';
  context.fillText('Göreli ışık', left, gridTop - 12);
  context.font = '10px Manrope, sans-serif';
  context.fillText('%100', 3, gridTop + 4);
  context.fillText('%91', 3, gridBottom + 3);
  context.textAlign = 'right';
  context.fillText('Zaman', right, height - 7);
  context.textAlign = 'left';
}

if (transitCanvas.getContext('2d')) {
  transitCanvas.hidden = false;
  transitSlider.closest('.transit-scrub').hidden = false;
  planetSize.closest('.transit-scrub').hidden = false;
  function resizePlanet() {
    planetRatio = planetSize.valueAsNumber / 100;
    samples = Array.from({ length: 301 }, (_, i) => obscuredLight(i / 300, planetRatio));
    const label = `Yıldıza oranı %${planetSize.value}`;
    show('planetSizeLabel', label);
    planetSize.setAttribute('aria-valuetext', label);
    drawTransit();
    describeTransit();
  }
  planetSize.addEventListener('input', resizePlanet);
  resizePlanet();
  new ResizeObserver(drawTransit).observe(transitCanvas);
  playback(transitButton, transitSlider, time => {
    transitTime = time;
    drawTransit();
    describeTransit();
  }, () => 6000);
}

function revealLinkedModel() {
  const anchor = document.getElementById(location.hash.slice(1));
  let details = anchor?.closest('.osai-article details');
  let opened = false;
  while (details) {
    opened ||= !details.open;
    details.open = true;
    details = details.parentElement.closest('.osai-article details');
  }
  if (opened) anchor.scrollIntoView();
}
window.addEventListener('hashchange', revealLinkedModel);
revealLinkedModel();
