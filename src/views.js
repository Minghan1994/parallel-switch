// Front ↔ Parallel transition: interpolates every field of the VIEWS poses with a cubic ease.
const ease = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const lerp = (a, b, k) => a + (b - a) * k;
// works for any pose shape: numbers lerp, arrays lerp element-wise
export const mix = (a, b, k) => Object.fromEntries(Object.entries(a).map(([key, v]) =>
  [key, Array.isArray(v) ? v.map((x, i) => lerp(x, b[key][i], k)) : lerp(v, b[key], k)]));

// duration(): transition length in ms, read per frame (0 = jump, e.g. for prefers-reduced-motion)
export function createViewController(initial, duration) {
  let from = initial, to = initial, t0 = -Infinity;
  const progress = now => { const d = duration(); return d > 0 ? Math.min(1, (now - t0) / d) : 1; };
  return {
    // the pose at time `now`, and whether a transition is still running
    sample(now) {
      const k = progress(now);
      return { pose: mix(from, to, ease(k)), moving: k < 1 };
    },
    go(view, now) {
      from = mix(from, to, ease(progress(now)));   // continue from wherever a running transition is
      to = view;
      t0 = now;
    },
  };
}
