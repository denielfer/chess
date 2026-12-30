// The app's own piece set, drawn for it on a 100 x 100 square.

/** Colour and kind, as in "wn" or "bq". */
export type PieceCode = `${"w" | "b"}${"p" | "n" | "b" | "r" | "q" | "k"}`;

interface Drawing {
  /** Filled and outlined, from the back to the front. */
  parts: string[];
  /** Thin lines on top. */
  lines?: string[];
  /** Small filled dots on top: x, y, radius. */
  dots?: [number, number, number][];
}

const disc = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const FOOT = "M25 79H75Q80 79 80 84V88Q80 90 78 90H22Q20 90 20 88V84Q20 79 25 79Z";

const DRAWINGS: Record<string, Drawing> = {
  p: {
    parts: ["M43 44C43 58 38 66 29 79H71C62 66 57 58 57 44Z", "M36 43Q36 40 39 40H61Q64 40 64 43T61 46H39Q36 46 36 43Z", disc(50, 28, 13), FOOT],
  },
  r: {
    parts: ["M36 42H64L68 79H32Z", "M26 17H38V25H44V17H56V25H62V17H74V35L66 43H34L26 35Z", FOOT],
    lines: ["M31 34H69"],
  },
  n: {
    parts: [
      "M73 79C78 52 73 27 51 20L47 11L40 21C31 26 27 35 19 49C15 56 19 63 26 63C29 63 31 61 34 59C40 59 45 57 50 52C49 63 33 66 31 79Z",
      FOOT,
    ],
    lines: ["M57 28C66 38 68 54 65 71", "M25 56L31 53"],
    dots: [[40, 35, 3]],
  },
  b: {
    parts: ["M43 61C43 68 38 73 31 79H69C62 73 57 68 57 61Z", "M50 20C63 28 70 42 61 55H39C30 42 37 28 50 20Z", disc(50, 15, 5), "M35 58Q35 55 38 55H62Q65 55 65 58T62 61H38Q35 61 35 58Z", FOOT],
    lines: ["M57 28L48 41"],
  },
  q: {
    parts: [
      "M20 34L32 66H68L80 34L65 49L64 25L55 45L50 20L45 45L36 25L35 49Z",
      disc(20, 30, 5), disc(36, 21, 5), disc(50, 16, 5), disc(64, 21, 5), disc(80, 30, 5),
      "M32 66H68L72 79H28Z", FOOT,
    ],
    lines: ["M35 72H65"],
  },
  k: {
    parts: [
      "M46.5 8H53.5V14H60V21H53.5V31H46.5V21H40V14H46.5Z",
      "M24 40C30 29 43 28 50 35C57 28 70 29 76 40C80 49 73 57 68 66H32C27 57 20 49 24 40Z",
      "M32 66H68L72 79H28Z", FOOT,
    ],
    lines: ["M50 36V60", "M35 72H65"],
  },
};

const INK = {
  w: { fill: "#fbf9f3", edge: "#1f2624", line: "#1f2624" },
  b: { fill: "#343b3f", edge: "#0f1315", line: "#dfe3e0" },
};

/** The piece as SVG elements, on a 100 x 100 square. */
export function pieceShapes(code: PieceCode): string {
  const ink = INK[code[0] as "w" | "b"];
  const { parts, lines = [], dots = [] } = DRAWINGS[code[1]];
  return (
    `<g fill="${ink.fill}" stroke="${ink.edge}" stroke-width="3.4" stroke-linejoin="round">${parts.map((d) => `<path d="${d}"/>`).join("")}</g>` +
    `<g fill="none" stroke="${ink.line}" stroke-width="2.8" stroke-linecap="round">${lines.map((d) => `<path d="${d}"/>`).join("")}</g>` +
    `<g fill="${ink.line}">${dots.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}</g>`
  );
}

/** The piece as a complete SVG document. */
export const pieceSvg = (code: PieceCode): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${pieceShapes(code)}</svg>`;

const images = new Map<PieceCode, string>();

/** The piece as an address for an <img>. */
export function pieceImage(code: PieceCode): string {
  let image = images.get(code);
  if (!image) images.set(code, (image = "data:image/svg+xml," + encodeURIComponent(pieceSvg(code))));
  return image;
}
