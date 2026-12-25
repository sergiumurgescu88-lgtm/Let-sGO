import type { CandlePoint, VolumeProfileBucket } from './tradingTypes';

export interface VolumeProfileSummary {
  buckets: VolumeProfileBucket[];
  poc: VolumeProfileBucket | null;
  vah: number;
  val: number;
  totalVolume: number;
}

/**
 * Ported directly from sergiumurgescu88-lgtm/amxtoday/lib/indicators.ts
 */
export function calculateVolumeProfile(
  candles: CandlePoint[],
  bucketCount = 16
): VolumeProfileSummary {
  if (candles.length === 0) {
    return { buckets: [], poc: null, vah: 0, val: 0, totalVolume: 0 };
  }

  let minPrice = Infinity;
  let maxPrice = -Infinity;
  for (const c of candles) {
    if (c.low < minPrice) minPrice = c.low;
    if (c.high > maxPrice) maxPrice = c.high;
  }

  const range = Math.max(0.0005, maxPrice - minPrice);
  const step = range / bucketCount;
  const decimals = maxPrice < 20 ? 5 : 2;

  const rawBuckets: VolumeProfileBucket[] = Array.from({ length: bucketCount }, (_, idx) => {
    const low = Number((minPrice + idx * step).toFixed(decimals));
    const high = Number((low + step).toFixed(decimals));
    return {
      priceLow: low,
      priceHigh: high,
      priceMid: Number(((low + high) / 2).toFixed(decimals)),
      volume: 0,
      buyVolume: 0,
      sellVolume: 0,
      pctOfMax: 0,
    };
  });

  for (const c of candles) {
    const typical = (c.high + c.low + c.close) / 3;
    const idx = Math.min(bucketCount - 1, Math.max(0, Math.floor((typical - minPrice) / step)));
    const weight = c.volume > 0 ? c.volume : 1;
    rawBuckets[idx].volume += weight;
    if (c.close >= c.open) rawBuckets[idx].buyVolume += weight;
    else rawBuckets[idx].sellVolume += weight;
  }

  let pocIdx = 0;
  let totalVolume = 0;
  for (let i = 0; i < rawBuckets.length; i += 1) {
    totalVolume += rawBuckets[i].volume;
    if (rawBuckets[i].volume > rawBuckets[pocIdx].volume) pocIdx = i;
  }

  let accumulated = rawBuckets[pocIdx].volume;
  let lowIdx = pocIdx;
  let highIdx = pocIdx;
  while (accumulated < totalVolume * 0.7 && (lowIdx > 0 || highIdx < rawBuckets.length - 1)) {
    const belowVol = lowIdx > 0 ? rawBuckets[lowIdx - 1].volume : -1;
    const aboveVol = highIdx < rawBuckets.length - 1 ? rawBuckets[highIdx + 1].volume : -1;
    if (aboveVol >= belowVol && highIdx < rawBuckets.length - 1) {
      highIdx += 1;
      accumulated += rawBuckets[highIdx].volume;
    } else if (lowIdx > 0) {
      lowIdx -= 1;
      accumulated += rawBuckets[lowIdx].volume;
    } else {
      break;
    }
  }

  const maxVol = Math.max(1, ...rawBuckets.map((b) => b.volume));
  const buckets = rawBuckets.map((b) => ({
    ...b,
    pctOfMax: Number(((b.volume / maxVol) * 100).toFixed(1)),
  }));

  return {
    buckets,
    poc: buckets[pocIdx],
    val: buckets[lowIdx].priceLow,
    vah: buckets[highIdx].priceHigh,
    totalVolume,
  };
}
