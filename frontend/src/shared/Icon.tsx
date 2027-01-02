// The app's own icons: strokes on a 20 x 20 square, in the colour of the text around them.
const PATHS = {
  first: "M5 4v12M15 4l-6 6 6 6",
  previous: "M12.5 4l-6 6 6 6",
  next: "M7.5 4l6 6-6 6",
  last: "M15 4v12M5 4l6 6-6 6",
  flip: "M6 16V4M3 7l3-3 3 3M14 4v12M11 13l3 3 3-3",
  undo: "M7.5 4L3.5 8l4 4M4 8h7.5a4.25 4.25 0 010 8.5H8",
  // Pages.
  play: "M10 3a2.75 2.75 0 110 5.5A2.75 2.75 0 0110 3zM8.4 8.6c0 2.7-.9 4.6-2.5 6.1h8.2c-1.6-1.5-2.5-3.4-2.5-6.1M4.5 17.2h11",
  analysis: "M3 3v14h14M6.5 12.5l3-4 2.8 2.2L16.5 5",
  puzzles: "M8 5V4.2a2 2 0 114 0V5h3a1 1 0 011 1v3h-.8a2 2 0 100 4h.8v3a1 1 0 01-1 1H5a1 1 0 01-1-1v-3h.8a2 2 0 100-4H4V6a1 1 0 011-1z",
  study: "M10 5.4C8 4 5.6 3.6 3 4v11.2c2.6-.4 5 0 7 1.4 2-1.4 4.4-1.8 7-1.4V4c-2.6-.4-5 0-7 1.4zM10 5.4v11.2",
  games: "M3.5 5h.01M7.5 5h9M3.5 10h.01M7.5 10h9M3.5 15h.01M7.5 15h9",
  skills: "M4 16.5v-5M8 16.5v-9M12 16.5V10M16 16.5V3.5",
  settings: "M3.5 6h6M14.5 6h2M3.5 14h2M10.5 14h6M12 3.8a2.2 2.2 0 110 4.4 2.2 2.2 0 010-4.4zM8 11.8a2.2 2.2 0 110 4.4 2.2 2.2 0 010-4.4z",
  // Actions.
  plus: "M10 4v12M4 10h12",
  check: "M4 10.5l4 4 8-9",
  cross: "M5 5l10 10M15 5L5 15",
  trash: "M4 6h12M8 6V3.8h4V6M5.8 6l.7 10.2h7L14.2 6M8.6 9v4.4M11.4 9v4.4",
  edit: "M4 16l1-4 8.4-8.4 3 3L8 15z",
  copy: "M7.5 7.5H16V16H7.5zM4 12.5V4h8.5",
  bring: "M10 3v9M6.5 8.5L10 12l3.5-3.5M4 16.5h12",
  search: "M9 4a5 5 0 110 10A5 5 0 019 4zM12.8 12.8l3.7 3.7",
  flag: "M5 17V3.5M5 4h9.5l-2 3.5 2 3.5H5",
  equals: "M4 7.5h12M4 12.5h12",
  bulb: "M7.6 13.4C6 12.3 5 10.8 5 8.9a5 5 0 0110 0c0 1.9-1 3.4-2.6 4.5zM8 16.6h4",
  bar: "M6.5 3h7v14h-7zM6.5 11h7",
  again: "M4 9.5a6 6 0 0110.2-3.8L16.2 7.5M16.4 3.4v4.2h-4.2M16 10.5a6 6 0 01-10.2 3.8L3.8 12.5M3.6 16.6v-4.2h4.2",
  forward: "M4 10h11.5M11 5.5l4.5 4.5-4.5 4.5",
  down: "M4.5 7.5l5.5 5.5 5.5-5.5",
  clock: "M10 3.2a6.8 6.8 0 110 13.6 6.8 6.8 0 010-13.6zM10 6.4V10l2.6 2",
  more: "M4.5 10h.01M10 10h.01M15.5 10h.01",
  help: "M7.2 7.4a2.9 2.9 0 115.4 1.4c-.7 1.2-2.6 1.5-2.6 3.4M10 15.8h.01",
};
export type IconName = keyof typeof PATHS;

export const Icon = ({ name }: { name: IconName }) => (
  <svg className="icon" viewBox="0 0 20 20" aria-hidden="true"><path d={PATHS[name]} /></svg>
);
