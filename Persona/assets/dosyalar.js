import { playback, reveal } from './lab-motion.js';
import { battery, periods, waterUse, matches, photos } from './lab-models.js';

const format = (value, digits = 2) => value.toLocaleString('tr-TR', { maximumFractionDigits: digits });
const volume = ml => ml >= 1000 ? format(ml / 1000, 3) + ' L' : format(ml, 3) + ' mL';

function range(figure, render) {
  const control = figure.querySelector('.lab-control');
  const input = control.querySelector('input');
  const update = () => {
    const label = render(input.valueAsNumber);
    control.querySelector('output').textContent = label;
    input.setAttribute('aria-valuetext', label);
  };
  input.addEventListener('input', update);
  update();
  control.hidden = false;
}

function options(figure, keys, render) {
  const state = {};
  for (const key of keys) {
    const group = figure.querySelector(`[data-${key}-group]`);
    group.hidden = false;
    state[key] = group.querySelector('[aria-pressed=true]').dataset[key];
    for (const button of group.children) button.addEventListener('click', () => {
      state[key] = button.dataset[key];
      for (const option of group.children) option.setAttribute('aria-pressed', String(option === button));
      render(state);
    });
  }
  range(figure, value => render(state, value));
}

function shop(figure) {
  const row = figure.querySelector('.ledger-row:last-child');
  const nails = [...figure.querySelectorAll('.nail-rack i')];
  range(figure, count => {
    const hours = count / 20;
    row.querySelector('i').style.width = hours / 15 * 100 + '%';
    row.querySelector('b').textContent = format(hours) + ' saat';
    const added = nails.filter((nail, i) => {
      const active = i < count / 10;
      const fresh = active && !nail.classList.contains('ink');
      nail.classList.toggle('ink', active);
      return fresh;
    });
    reveal(added);
    figure.querySelector('.lab-result').textContent = hours === 10
      ? '200 çivide eski çalışma süresine döndün. İki kat sipariş, aynı 10 saat.'
      : `Eski siparişe göre ${format(Math.abs(hours - 10))} saat daha ${hours > 10 ? 'fazla' : 'az'} iş var.`;
    return count + ' çivi';
  });
}

function orbit(figure) {
  const bodies = figure.querySelectorAll('[data-body]');
  const time = figure.querySelector('#orbitTime');
  const output = figure.querySelector('output[for="orbitTime"]');
  const caption = figure.querySelector('.lab-caption');
  const description = caption.textContent;
  let radius = 2;
  let period = periods(radius);
  const seek = playback(figure.querySelector('[data-run]'), time, t => {
    const elapsed = t * period.second;
    [period.first, period.second].forEach((cycle, i) => {
      bodies[i].setAttribute('transform', `rotate(${360 * elapsed / cycle}) translate(0 ${-30 * radius})`);
    });
    output.textContent = format(elapsed) + ' birim';
    time.setAttribute('aria-valuetext', output.textContent);
  }, () => 2000 * period.second);
  time.closest('.lab-control').hidden = false;
  range(figure, distance => {
    radius = distance;
    period = periods(radius);
    caption.textContent = radius === 1
      ? 'Referans uzaklığında iki kural aynı sonucu veriyor. Noktalar üst üste kalır.'
      : description;
    figure.querySelector('[data-track]').setAttribute('r', radius * 30);
    figure.querySelector('[data-first]').textContent = format(period.first) + ' birim';
    figure.querySelector('[data-second]').textContent = format(period.second) + ' birim';
    seek(0);
    return format(radius) + ' kat';
  });
}

function leaf(figure) {
  const [guessGrid, resultGrid] = figure.querySelectorAll('.leaf-pair > div');
  const answer = figure.querySelector('.leaf-answer');
  const button = figure.querySelector('[data-reveal]');
  const input = figure.querySelector('input');
  button.hidden = false;
  resultGrid.classList.add('concealed');
  answer.textContent = '';
  range(figure, guess => {
    [...guessGrid.querySelectorAll('i')].forEach((item, i) => item.classList.toggle('marked', i < guess));
    guessGrid.querySelector('b').textContent = guess + ' / ' + photos;
    return guess + ' / ' + photos;
  });
  button.addEventListener('click', () => {
    const show = !resultGrid.classList.toggle('concealed');
    input.disabled = show;
    button.textContent = show ? 'Yeniden tahmin et' : 'Sonucu aç';
    if (!show) {
      answer.textContent = '';
      input.focus();
      return;
    }
    reveal(resultGrid.querySelectorAll('.marked'));
    const difference = input.valueAsNumber - matches;
    const feedback = difference === 0 ? 'Tam isabet.' :
      `Tahminin sonuçtan ${Math.abs(difference)} fotoğraf daha ${difference > 0 ? 'yüksek' : 'düşük'}.`;
    answer.textContent = `Dış testte yaklaşık ${matches} / ${photos} doğru (%${format(100 * matches / photos)}). ${feedback}`;
  });
}

function cases(figure) {
  const progress = figure.querySelector('.case-progress');
  const files = [...figure.querySelectorAll('.case-file')];
  function update() {
    const done = files.filter(file => file.querySelector('[aria-pressed=true]')).length;
    progress.querySelector('progress').value = done;
    progress.querySelector('span').textContent = `${done} / ${files.length} dosya`;
  }
  for (const file of files) {
    const choices = file.querySelector('.case-choices');
    const evidence = file.querySelector('.case-evidence');
    evidence.hidden = true;
    choices.hidden = false;
    for (const button of choices.children) button.addEventListener('click', () => {
      for (const option of choices.children) option.setAttribute('aria-pressed', String(option === button));
      const choice = file.querySelector('[data-choice]');
      choice.textContent = button.dataset.feedback;
      choice.hidden = evidence.hidden = false;
      update();
      reveal(evidence.children);
    });
  }
  update();
  progress.hidden = false;
}

function water(figure) {
  const daily = figure.querySelector('.water-daily');
  const notes = {
    median: 'Her ölçünün ortanca değeri gösteriliyor.',
    p90: 'Her ölçü için sorguların yaklaşık %90’ı o değerde veya altında.',
    mean: 'Örneklem ortalamaları gösteriliyor.',
  };
  daily.hidden = false;
  options(figure, ['stat','hydro'], ({ stat, hydro }, count = figure.querySelector('input').valueAsNumber) => {
    const single = waterUse(stat, hydro);
    for (const key of ['direct', 'indirect']) {
      const vessel = figure.querySelector(`[data-vessel="${key}"]`);
      vessel.querySelector('i').style.setProperty('--fill', single[key] / Number(vessel.dataset.max));
      vessel.querySelector('b').textContent = volume(single[key]);
    }
    figure.querySelector('.water-note').textContent =
      `${notes[stat]} Sorgu başına ${format(single.energy)} Wh ve ${format(single.co2)} g CO₂e. İki kabın ölçeği aynı.`;
    const total = waterUse(stat, hydro, count);
    daily.querySelector('strong').textContent = stat === 'mean' ? 'Ortalama üzerinden günlük tahmin' :
      'Seçili değerler × sorgu sayısı. Günlük dağılımı göstermez.';
    const readings = [format(total.energy) + ' Wh', volume(total.direct), volume(total.indirect), format(total.co2) + ' g CO₂e'];
    daily.querySelectorAll('dd').forEach((cell, i) => { cell.textContent = readings[i]; });
    return count + ' sorgu';
  });
}

function pet(figure) {
  const risk = { safety: 'düşük', coach: 'orta', memory: 'yüksek' };
  options(figure, ['compute','mode'], ({ compute, mode }, wh = figure.querySelector('input').valueAsNumber) => {
    const { hours, mw, dayWh } = battery(mode, compute, wh);
    const remaining = Math.max(0, 1 - dayWh / wh);
    figure.querySelector('[data-life]').textContent = hours >= 48 ? format(hours / 24) + ' gün' : format(hours) + ' saat';
    figure.querySelector('[data-power]').textContent = format(mw, 0) + ' mW';
    figure.querySelector('[data-left]').textContent = '%' + format(remaining * 100, 1);
    figure.querySelector('.battery i').style.setProperty('--fill', remaining);
    const delta = dayWh - wh;
    const result = delta > 0 ? `24 saat için ${format(delta)} Wh daha gerekir.` :
      delta < 0 ? `24 saat sonunda ${format(-delta)} Wh kalır.` : 'Pil tam 24 saat dayanır.';
    figure.querySelector('.pet-note').textContent = `${wh} Wh pil bu güçte ${format(hours)} saat dayanır. ${result}`;
    const privacy = compute === 'local' ? 'Kayıtlar cihazda kalıyor.' : 'İşlenen veriler dış sunucuya gidiyor. Bağlantı gerekiyor.';
    figure.querySelector('.pet-privacy').textContent = `Bu senaryoda araya girme riski ${risk[mode]}. ${privacy}`;
    return wh + ' Wh';
  });
}

for (const figure of document.querySelectorAll('[data-lab]')) {
  ({ shop, orbit, leaf, case: cases, water, pet })[figure.dataset.lab](figure);
}
