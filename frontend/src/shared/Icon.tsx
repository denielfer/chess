const PATHS = {
  first: "M5 4v12M15 4l-6 6 6 6",
  previous: "M12.5 4l-6 6 6 6",
  next: "M7.5 4l6 6-6 6",
  last: "M15 4v12M5 4l6 6-6 6",
  flip: "M6 16V4M3 7l3-3 3 3M14 4v12M11 13l3 3 3-3",
  undo: "M7.5 4L3.5 8l4 4M4 8h7.5a4.25 4.25 0 010 8.5H8",
};

export const Icon = ({ name }: { name: keyof typeof PATHS }) => (
  <svg className="icon" viewBox="0 0 20 20" aria-hidden="true"><path d={PATHS[name]} /></svg>
);
