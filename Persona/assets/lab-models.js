// Per-query measures, preserved separately. Percentiles are marginal.
export const waterData = {
  median: { energy: .33, direct: .002, with: .91, without: .55, co2: .15 },
  p90: { energy: 2.7, direct: 1, with: 11, without: 4.9, co2: 1.5 },
  mean: { energy: 2.9, direct: .97, with: 11, without: 5.7, co2: 1.5 },
};

export function waterUse(stat, hydro, count = 1) {
  const entry = waterData[stat];
  return {
    energy: entry.energy * count, direct: entry.direct * count,
    indirect: entry[hydro] * count, co2: entry.co2 * count,
  };
}

// Illustrative average draw in mW. No assumptions about a specific product.
const power = { safety: [80, 250], coach: [350, 750], memory: [600, 1400] };
export function battery(mode, compute, wh) {
  const mw = power[mode][Number(compute === 'cloud')];
  const hours = wh * 1000 / mw;
  return { mw, hours, dayWh: mw * 24 / 1000 };
}

export function periods(radius) {
  return { first: radius, second: radius ** 1.5 };
}

export const photos = 121;
export const matches = 38;

export function growth(year, doubling, exponent) {
  const t = year / doubling;
  return [Math.log2(1 + t), t, t ** exponent];
}

export function obscuredLight(time, planetRatio) {
  const distance = Math.abs(time - .5) / .15;
  const r2 = planetRatio ** 2;
  if (distance >= 1 + planetRatio) return 0;
  if (distance <= 1 - planetRatio) return r2;
  const angle = value => Math.acos(Math.max(-1, Math.min(1, value)));
  const star = angle((distance ** 2 + 1 - r2) / (2 * distance));
  const planet = angle((distance ** 2 + r2 - 1) / (2 * distance * planetRatio));
  return Math.max(0, Math.min(r2, (star + r2 * planet - distance * Math.sin(star)) / Math.PI));
}
