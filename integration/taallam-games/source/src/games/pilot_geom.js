// where the landing pilot stops next to the animal: his whole body (width ~ .69 of his height, anchored at the centre) must stay clear of the animal's box by `margin`, so he is never hidden behind it or overlapping it.
// Left of the animal first (the old rule: gap before the animal, never left of x 120); when the left side has no room the pilot stands on the animal's right side instead.
export function pilotStandX({ L, R, gap, hh, W, margin = 12, minX = 120 }) {
  const half = hh * .345, maxX = W - half - 20;
  const left = Math.min(L - gap, L - half - margin);
  if (left >= minX) return left;
  const right = R + half + margin;
  if (right <= maxX) return right;
  return Math.max(half + 8, left);
}
