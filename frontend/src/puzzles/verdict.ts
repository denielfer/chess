// The mark on the board for a right or a wrong move: a disc with a tick or a cross, drawn for this app.
const draw = (fill: string, edge: string, glyph: string) =>
  "data:image/svg+xml," + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" fill="${fill}" stroke="${edge}" stroke-width="2.4"/>` +
    `<path d="${glyph}" fill="none" stroke="#fff" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  );

const RIGHT = draw("#3c9440", "#1c5524", "M14 25l7 7.4 13-15.6");
const WRONG = draw("#cf3527", "#75140c", "M16.4 16.4l15.2 15.2M31.6 16.4L16.4 31.6");

export const verdictImage = (right: boolean): string => (right ? RIGHT : WRONG);
