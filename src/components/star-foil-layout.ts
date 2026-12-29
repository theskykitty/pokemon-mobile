export const foilBands = 4;
/** Opacity of small, medium and large stars. The larger the star, the more it lets through, like on a real card. */
export const foilSizes = [1, 0.8, 0.6];

export type FoilLayer = {
  height: number;
  /** Largest star. Most of them are about half of it. */
  radius: number;
  /** Average area per star, in square points. */
  spacing: number;
  /** Distance over which stars thin out towards the top and bottom edge. */
  thinTop: number;
  thinBottom: number;
  seed: number;
};

/** Star outlines by diagonal band, then by size. The same input always gives the same stars. */
export function foilPaths(width: number, {height, radius: largest, spacing, thinTop, thinBottom, seed: start}: FoilLayer): string[][] {
  const paths = Array.from({length: foilBands}, () => foilSizes.map(() => ''));
  let seed = start;
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 0x100000000;
  };
  const smallest = largest * 0.35;
  const count = Math.round(width * height / spacing);
  for (let index = 0; index < count; index++) {
    const x = random() * width;
    const y = largest + random() * (height - largest * 2);
    const radius = smallest + (largest - smallest) * random() ** 3.2;
    const jitter = random() * 0.9;
    const density = Math.min(1, y / Math.max(1, thinTop), (height - y) / Math.max(1, thinBottom));
    if (random() > density) continue;
    const band = Math.floor((x + y * 0.7) / 62 + jitter) % foilBands;
    const share = radius / largest;
    const size = share < 0.5 ? 0 : share < 0.75 ? 1 : 2;
    const waist = radius * 0.14;
    const point = (dx: number, dy: number) => `${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}`;
    paths[band][size] += `M${point(0, -radius)}Q${point(waist, -waist)} ${point(radius, 0)}Q${point(waist, waist)} ${point(0, radius)}` +
      `Q${point(-waist, waist)} ${point(-radius, 0)}Q${point(-waist, -waist)} ${point(0, -radius)}Z`;
  }
  return paths;
}

/** Near stars fill the header. Far ones, smaller and fainter, continue behind the price and chart. */
export function foilLayers(near: number, total: number) {
  const farTop = Math.max(0, near - 70);
  return {
    near: {top: 0, silver: 0.17, light: 0.36, drift: 5,
      layout: {height: near, radius: 4, spacing: 1300, thinTop: 0, thinBottom: 60, seed: 151}},
    far: {top: farTop, silver: 0.1, light: 0.18, drift: 2,
      layout: {height: total - farTop, radius: 2.8, spacing: 1450, thinTop: 70, thinBottom: 80, seed: 24}},
  };
}
