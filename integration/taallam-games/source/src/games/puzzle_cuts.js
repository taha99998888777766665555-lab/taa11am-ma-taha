// Per-letter two-piece cut table for the puzzle game (offline-computed from Readex Pro 600; see PUZZLE_CUTS.md). cx,cy: cut point as a fraction of the body bbox; th: cut angle (deg); W: stroke width / longest bbox side; amp, lam: S-curve amplitude and wavelength in stroke widths.
export const CUTS = {"ا": {"cx": 0.4921, "cy": 0.4172, "th": 150, "W": 0.1534, "amp": 1.0, "lam": 1.9, "frac": 0.58}, "ب": {"cx": 0.4372, "cy": 0.4135, "th": 60, "W": 0.133, "amp": 0.6200000047683716, "lam": 2.2, "frac": 0.46}, "ت": {"cx": 0.527, "cy": 0.661, "th": 90, "W": 0.134, "amp": 0.4, "lam": 2.2, "frac": 0.41}, "ث": {"cx": 0.516, "cy": 0.3333, "th": 60, "W": 0.1341, "amp": 0.6200000047683716, "lam": 2.2, "frac": 0.42}, "ج": {"cx": 0.2782, "cy": 0.4172, "th": 15, "W": 0.125, "amp": 0.6200000047683716, "lam": 2.2, "frac": 0.49}, "ح": {"cx": 0.2782, "cy": 0.4172, "th": 15, "W": 0.125, "amp": 0.6200000047683716, "lam": 2.2, "frac": 0.49}, "خ": {"cx": 0.2766, "cy": 0.417, "th": 15, "W": 0.1245, "amp": 0.6200000047683716, "lam": 2.2, "frac": 0.49}, "د": {"cx": 0.5093, "cy": 0.5492, "th": 15, "W": 0.2209, "amp": 0.6200000047683716, "lam": 2.2, "frac": 0.42}, "ذ": {"cx": 0.5056, "cy": 0.55, "th": 15, "W": 0.2252, "amp": 0.6200000047683716, "lam": 2.2, "frac": 0.42}, "ر": {"cx": 0.6352, "cy": 0.5951, "th": 60, "W": 0.1605, "amp": 0.6200000047683716, "lam": 2.2, "frac": 0.57}, "ز": {"cx": 0.6331, "cy": 0.5966, "th": 60, "W": 0.1597, "amp": 0.6200000047683716, "lam": 2.2, "frac": 0.57}, "س": {"cx": 0.5087, "cy": 0.7905, "th": 45, "W": 0.0893, "amp": 0.6200000047683716, "lam": 2.2, "frac": 0.61}, "ش": {"cx": 0.5089, "cy": 0.7885, "th": 45, "W": 0.0911, "amp": 0.6200000047683716, "lam": 2.2, "frac": 0.61}, "ص": {"cx": 0.53, "cy": 0.6642, "th": 90, "W": 0.0843, "amp": 0.6200000047683716, "lam": 2.2, "frac": 0.51}, "ض": {"cx": 0.531, "cy": 0.6638, "th": 90, "W": 0.0841, "amp": 0.6200000047683716, "lam": 2.2, "frac": 0.51}, "ط": {"cx": 0.4692, "cy": 0.7239, "th": 105, "W": 0.1525, "amp": 0.6200000047683716, "lam": 2.2, "frac": 0.46}, "ظ": {"cx": 0.4688, "cy": 0.7245, "th": 105, "W": 0.1542, "amp": 0.6200000047683716, "lam": 2.2, "frac": 0.46}, "ع": {"cx": 0.24, "cy": 0.5307, "th": 15, "W": 0.1238, "amp": 0.6200000047683716, "lam": 2.2, "frac": 0.52}, "غ": {"cx": 0.2384, "cy": 0.5301, "th": 15, "W": 0.1237, "amp": 0.6200000047683716, "lam": 2.2, "frac": 0.52}, "ف": {"cx": 0.5052, "cy": 0.5342, "th": 60, "W": 0.1113, "amp": 0.6200000047683716, "lam": 2.2, "frac": 0.6}, "ك": {"cx": 0.831, "cy": 0.764, "th": 30, "W": 0.135, "amp": 0.4, "lam": 1.9, "frac": 0.52}, "ل": {"cx": 0.7018, "cy": 0.6166, "th": 30, "W": 0.1201, "amp": 1.0, "lam": 1.9, "frac": 0.4}, "م": {"cx": 0.6742, "cy": 0.5736, "th": 45, "W": 0.1227, "amp": 0.6200000047683716, "lam": 2.2, "frac": 0.59}, "ن": {"cx": 0.6832, "cy": 0.6096, "th": 75, "W": 0.1753, "amp": 0.6200000047683716, "lam": 2.2, "frac": 0.4}, "ه": {"cx": 0.6527, "cy": 0.8882, "th": 60, "W": 0.196, "amp": 0.6200000047683716, "lam": 2.2, "frac": 0.54}, "و": {"cx": 0.226, "cy": 0.433, "th": 0, "W": 0.1656, "amp": 0.4, "lam": 2.2, "frac": 0.55}, "ي": {"cx": 0.6873, "cy": 0.8734, "th": 45, "W": 0.1481, "amp": 0.6200000047683716, "lam": 2.2, "frac": 0.56}, "ق": {"cx": 0.3927, "cy": 0.4629, "th": 45, "W": 0.1554, "amp": 0.41999998688697815, "lam": 2.6, "frac": 0.61}};

// Hand-set jigsaw cuts (owner 18:45): straight inner cut line + round tab/socket. cx,cy: cut point as a fraction of the body bbox; th: cut line angle (deg); dir: which side gets the socket; kr/nk: knob head and neck size as a fraction of the stroke width at the cut.
// Jigsaw cuts for all 28 letters, keyed by the SHOWN glyph (core.js shownGlyph: alef = hamzated U+0623, ha = U+0647 + tatweel). Hand-picked from a node search (tests/puzzle_knob_all.node.mjs): one body piece each side, round head inside the stroke, all dots/hamza in one piece.
// ب ا(أ) س ع ق were reviewed by the owner; the others are generated picks (node mask render only, not yet seen on the page).
export const KNOB = {
  "ب": { cx: 0.45, cy: 0.45, th: 90, dir: -1 },
  "أ": { cx: 0.35, cy: 0.6, th: 0, dir: -1, kr: 0.45, nk: 0.3 },
  "ت": { cx: 0.35, cy: 0.8, th: 90, dir: -1, kr: 0.45, nk: 0.3 },
  "ث": { cx: 0.35, cy: 0.3, th: 90, dir: -1, kr: 0.45, nk: 0.3 },
  "ج": { cx: 0.65, cy: 0.6, th: 150, dir: 1, kr: 0.45, nk: 0.3 },
  "ح": { cx: 0.65, cy: 0.6, th: 150, dir: 1, kr: 0.45, nk: 0.3 },
  "خ": { cx: 0.65, cy: 0.6, th: 150, dir: 1, kr: 0.45, nk: 0.3 },
  "د": { cx: 0.5, cy: 0.7, th: 60, dir: -1, kr: 0.45, nk: 0.3 },
  "ذ": { cx: 0.5, cy: 0.7, th: 60, dir: -1, kr: 0.45, nk: 0.3 },
  "ر": { cx: 0.35, cy: 0.4, th: 60, dir: -1, kr: 0.45, nk: 0.3 },
  "ز": { cx: 0.65, cy: 0.9, th: 60, dir: -1, kr: 0.45, nk: 0.3 },
  "س": { cx: 0.7, cy: 0.9, th: 30, dir: 1, kr: 0.45, nk: 0.2 },
  "ش": { cx: 0.35, cy: 0.9, th: 60, dir: -1, kr: 0.45, nk: 0.3 },
  "ص": { cx: 0.65, cy: 0.3, th: 30, dir: 1, kr: 0.45, nk: 0.3 },
  "ض": { cx: 0.65, cy: 0.3, th: 30, dir: 1, kr: 0.45, nk: 0.3 },
  "ط": { cx: 0.35, cy: 0.5, th: 0, dir: 1, kr: 0.45, nk: 0.3 },
  "ظ": { cx: 0.35, cy: 0.5, th: 0, dir: 1, kr: 0.45, nk: 0.3 },
  "ع": { cx: 0.6, cy: 0.65, th: 150, dir: 1, kr: 0.45, nk: 0.3 },
  "غ": { cx: 0.5, cy: 0.7, th: 150, dir: 1, kr: 0.45, nk: 0.3 },
  "ف": { cx: 0.5, cy: 0.5, th: 30, dir: -1, kr: 0.45, nk: 0.3 },
  "ق": { cx: 0.3, cy: 0.4, th: 30, dir: -1, kr: 0.45, nk: 0.2 },
  "ك": { cx: 0.35, cy: 0.6, th: 30, dir: -1, kr: 0.45, nk: 0.3 },
  "ل": { cx: 0.65, cy: 0.8, th: 30, dir: -1, kr: 0.45, nk: 0.2 },
  "م": { cx: 0.5, cy: 0.7, th: 60, dir: -1, kr: 0.45, nk: 0.3 },
  "ن": { cx: 0.5, cy: 0.6, th: 60, dir: -1, kr: 0.45, nk: 0.2 },
  "هـ": { cx: 0.65, cy: 0.4, th: 120, dir: -1, kr: 0.45, nk: 0.2 },
  "و": { cx: 0.35, cy: 0.6, th: 0, dir: -1, kr: 0.45, nk: 0.2 },
  "ي": { cx: 0.65, cy: 0.7, th: 30, dir: -1, kr: 0.45, nk: 0.2 },
};
