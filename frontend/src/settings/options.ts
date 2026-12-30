// Choices offered on the page.

/** Colours of the board. style.css draws them, as theme-brown and so on; the backend knows the names too. */
export const THEMES = [
  ["brown", "Brown"], ["walnut", "Walnut"], ["green", "Green"], ["blue", "Blue"], ["slate", "Slate"], ["plum", "Plum"],
] as const;

const MEMORY = [256, 512, 1024, 2048, 4096, 8192];

export const memoryLabel = (mb: number): string => (mb >= 1024 && mb % 1024 === 0 ? `${mb / 1024} GB` : `${mb} MB`);

/** The list, plus the saved value when it is not one of the usual ones. */
export const memoryOptions = (current: number): number[] =>
  current > 0 && !MEMORY.includes(current) ? [...MEMORY, current].sort((a, b) => a - b) : MEMORY;

/** Highest thread count to offer; never below the saved value, so the control shows the truth. */
export const maxThreads = (cores: number | undefined, current: number): number => Math.max(1, cores || 1, current);
