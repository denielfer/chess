// The app's own icons for the kinds of move, drawn on a 48 x 48 square. Each family has its
// own outline, so that they can be told apart without the colour.

type Point = [number, number];
const C = 24;

const n = (v: number) => String(Math.round(v * 100) / 100);

/** A polygon with softened corners. */
function soft(points: Point[], radius: number): string {
  const at = (p: Point, q: Point): Point => {
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const t = Math.min(radius, d / 2) / d;
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  };
  return points.map((p, i) => {
    const [ax, ay] = at(p, points[(i + points.length - 1) % points.length]);
    const [bx, by] = at(p, points[(i + 1) % points.length]);
    return `${i ? "L" : "M"}${n(ax)} ${n(ay)}Q${n(p[0])} ${n(p[1])} ${n(bx)} ${n(by)}`;
  }).join("") + "Z";
}

/** Points on circles around the centre; several radii make a star. */
const ring = (count: number, radii: number[], turn = 0): Point[] =>
  Array.from({ length: count }, (_, i) => {
    const a = ((i / count) * 360 + turn - 90) * (Math.PI / 180);
    const r = radii[i % radii.length];
    return [C + r * Math.cos(a), C + r * Math.sin(a)];
  });

const OUTLINES = {
  gem: soft([[14, 4.5], [34, 4.5], [45, 18], [24, 45], [3, 18]], 4),
  seal: soft(ring(20, [21.5, 18.6]), 3),
  disc: soft(ring(24, [20.5]), 6),
  hexagon: soft(ring(6, [22.5]), 7),
  burst: soft(ring(18, [23, 17.2]), 1.6),
};

// Glyphs: white strokes and fills.
const bang = (x: number, top = 11.5, end = 27, dot = 33.6) =>
  `<path d="M${x - 3.1} ${top + 1.6}Q${x - 3.1} ${top - 1.4} ${x} ${top - 1.4}T${x + 3.1} ${top + 1.6}L${x + 1.7} ${end - 1}Q${x + 1.6} ${end + 0.6} ${x} ${end + 0.6}T${x - 1.7} ${end - 1}Z"/><circle cx="${x}" cy="${dot}" r="2.9"/>`;
const ask = (x: number, s = 1) =>
  `<g transform="translate(${x} 0) scale(${s} 1)"><path d="M-6.2 17.6C-6 9.6 6.4 9.4 6.4 17C6.4 22 0.2 21.8 0.2 27.4" fill="none" stroke="#fff" stroke-width="${n(4.7 / Math.sqrt(s))}" stroke-linecap="round"/><circle cx="0.2" cy="34.6" r="2.95"/></g>`;
const line = (d: string, width: number) =>
  `<path d="${d}" fill="none" stroke="#fff" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

interface Drawing { outline: keyof typeof OUTLINES; light: string; dark: string; edge: string; glyph: string; facets?: string }

const DRAWINGS: Record<string, Drawing> = {
  brilliant: {
    outline: "gem", light: "#c9a2ff", dark: "#7b3fe0", edge: "#43198f",
    facets: `<path d="M3 18H45M14 4.5L17 18L24 45L31 18L34 4.5" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="1.4"/>`,
    glyph: bang(18.6, 10.5, 24, 30.2) + bang(29.4, 10.5, 24, 30.2),
  },
  great: { outline: "seal", light: "#8cc4ff", dark: "#2b74d8", edge: "#123f86", glyph: bang(24) },
  best: {
    outline: "seal", light: "#93dc7c", dark: "#3c9440", edge: "#1c5524",
    glyph: `<path d="M12.6 17.2L18.4 22.2L24 13L29.6 22.2L35.4 17.2L33 30H15Z" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/><path d="M15.4 34.6H32.6" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>`,
  },
  excellent: { outline: "disc", light: "#b2e08c", dark: "#62a844", edge: "#356423", glyph: line("M15 24.4L24 15.6L33 24.4M15 33.4L24 24.6L33 33.4", 4.6) },
  good: { outline: "disc", light: "#c5d6ab", dark: "#839f68", edge: "#4a5e38", glyph: line("M14.6 28.6L24 19.4L33.4 28.6", 5) },
  book: {
    outline: "disc", light: "#e0b98c", dark: "#a47446", edge: "#5f3f20",
    glyph: `<path d="M24 16.6C20.6 13.6 15.8 13.2 11.6 14.2V32.2C15.8 31.2 20.6 31.8 24 34.6C27.4 31.8 32.2 31.2 36.4 32.2V14.2C32.2 13.2 27.4 13.6 24 16.6Z"/><path d="M24 17.6V33.2" stroke="#a47446" stroke-width="2.2"/><path d="M15.4 19.6L20 20.6M15.4 24.6L20 25.6M32.6 19.6L28 20.6M32.6 24.6L28 25.6" stroke="#a47446" stroke-width="1.7" stroke-linecap="round"/>`,
  },
  forced: {
    outline: "disc", light: "#b9cad3", dark: "#6f8794", edge: "#3b4c56",
    glyph: line("M18 22V17.6A6 6 0 0 1 30 17.6V22", 3.6) + `<rect x="14" y="21" width="20" height="14.4" rx="3.2"/><circle cx="24" cy="26.8" r="2.3" fill="#6f8794"/><path d="M24 27V31" stroke="#6f8794" stroke-width="2.2" stroke-linecap="round"/>`,
  },
  inaccuracy: { outline: "hexagon", light: "#ffdf6e", dark: "#dba21b", edge: "#7d5907", glyph: ask(18.4, 0.82) + bang(31.8) },
  mistake: { outline: "hexagon", light: "#ffb56b", dark: "#e2761c", edge: "#84400a", glyph: ask(24) },
  miss: {
    outline: "hexagon", light: "#ffa9cd", dark: "#d6568f", edge: "#7c2550",
    glyph: line("M33.4 20.4A10.4 10.4 0 1 1 27.6 14.6", 3.6) + `<circle cx="23.6" cy="24.4" r="3.4"/>` + line("M30.6 17.4L36 12", 3.6),
  },
  blunder: { outline: "burst", light: "#ff8d7c", dark: "#cf3527", edge: "#75140c", glyph: ask(17.2, 0.72) + ask(30.6, 0.72) },
};

/** The icon as a complete SVG document, or "" for an unknown kind. */
export function classSvg(id: string): string {
  const k = DRAWINGS[id];
  if (!k) return "";
  const d = OUTLINES[k.outline];
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><defs>' +
    `<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${k.light}"/><stop offset="1" stop-color="${k.dark}"/></linearGradient>` +
    '<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
    `<clipPath id="c"><path d="${d}"/></clipPath></defs>` +
    `<path d="${d}" fill="url(#f)" stroke="${k.edge}" stroke-width="2"/>` +
    '<g clip-path="url(#c)"><ellipse cx="24" cy="5" rx="24" ry="13" fill="url(#g)"/>' + (k.facets ?? "") + "</g>" +
    `<g transform="translate(0 1.3)" opacity=".35" style="filter:brightness(0)">${k.glyph}</g>` +
    `<g fill="#fff">${k.glyph}</g></svg>`
  );
}

const images = new Map<string, string>();

/** The icon as an address for an <img>. */
export function classIcon(id: string): string {
  let image = images.get(id);
  if (image === undefined) images.set(id, (image = "data:image/svg+xml," + encodeURIComponent(classSvg(id))));
  return image;
}
