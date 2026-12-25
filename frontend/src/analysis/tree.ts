// The analysis tree: one root position, moves as nodes. children[0] continues the line,
// the other children are variations. All functions return a new tree.
import { replay, START_FEN, turnOf, type Color, type Replay } from "../shared/chess";

export const ROOT = 0;

export interface TreeNode {
  id: number;
  /** -1 for the root. */
  parent: number;
  uci: string;
  san: string;
  /** Position after the move. */
  fen: string;
  children: number[];
}

export interface Tree {
  /** "" = standard start. */
  startFen: string;
  nodes: Record<number, TreeNode>;
  nextId: number;
}

export function newTree(startFen = ""): Tree {
  const fen = replay(startFen, []).fens[0];
  return {
    startFen: fen === START_FEN ? "" : fen,
    nodes: { [ROOT]: { id: ROOT, parent: -1, uci: "", san: "", fen, children: [] } },
    nextId: 1,
  };
}

/** Throws if a move is illegal. */
export function treeFrom(startFen: string, moves: string[]): Tree {
  return addLine(newTree(startFen), ROOT, moves).tree;
}

/**
 * Plays moves from a node, reusing the moves already there. New moves are appended after
 * the existing ones, so they become a variation where a line already exists.
 * Returns the node reached. Throws if a move is illegal.
 */
export function addLine(tree: Tree, from: number, moves: string[]): { tree: Tree; id: number } {
  let at = from;
  let i = 0;
  for (; i < moves.length; i++) {
    const next = tree.nodes[at].children.find((c) => tree.nodes[c].uci === moves[i]);
    if (next === undefined) break;
    at = next;
  }
  if (i === moves.length) return { tree, id: at };

  const rest = moves.slice(i);
  const { fens, sans } = replay(tree.nodes[at].fen, rest);
  const nodes = { ...tree.nodes };
  let nextId = tree.nextId;
  rest.forEach((uci, k) => {
    const id = nextId++;
    nodes[at] = { ...nodes[at], children: [...nodes[at].children, id] };
    nodes[id] = { id, parent: at, uci, san: sans[k], fen: fens[k + 1], children: [] };
    at = id;
  });
  return { tree: { ...tree, nodes, nextId }, id: at };
}

/** Node ids from the root (included) to id (included). */
export function pathTo(tree: Tree, id: number): number[] {
  const path: number[] = [];
  for (let at = id; at !== -1; at = tree.nodes[at].parent) path.push(at);
  return path.reverse();
}

export const movesOf = (tree: Tree, path: number[]): string[] => path.slice(1).map((id) => tree.nodes[id].uci);

/** Follows first children from id (included) to the end of the line. */
export function lineFrom(tree: Tree, id: number): number[] {
  const line = [id];
  for (let next = tree.nodes[id].children[0]; next !== undefined; next = tree.nodes[next].children[0]) line.push(next);
  return line;
}

export const mainLine = (tree: Tree): number[] => lineFrom(tree, ROOT);

/** First move of the variation that holds id, or null when id is on the main line. */
export function variationStart(tree: Tree, id: number): number | null {
  for (let at = id; at !== ROOT; at = tree.nodes[at].parent) {
    if (tree.nodes[tree.nodes[at].parent].children[0] !== at) return at;
  }
  return null;
}

/** Makes the line through id the main line; what was there before becomes a variation. */
export function promote(tree: Tree, id: number): Tree {
  const nodes = { ...tree.nodes };
  for (let at = id; at !== ROOT; at = nodes[at].parent) {
    const parent = nodes[nodes[at].parent];
    if (parent.children[0] !== at) {
      nodes[parent.id] = { ...parent, children: [at, ...parent.children.filter((c) => c !== at)] };
    }
  }
  return { ...tree, nodes };
}

/** Removes a move and everything after it. The root cannot be removed. */
export function remove(tree: Tree, id: number): Tree {
  if (id === ROOT) return tree;
  const nodes = { ...tree.nodes };
  const parent = nodes[nodes[id].parent];
  nodes[parent.id] = { ...parent, children: parent.children.filter((c) => c !== id) };
  const doomed = [id];
  for (let at = doomed.pop(); at !== undefined; at = doomed.pop()) {
    doomed.push(...nodes[at].children);
    delete nodes[at];
  }
  return { ...tree, nodes };
}

/** The neighbouring alternative to this move, or null. */
export function sibling(tree: Tree, id: number, step: 1 | -1): number | null {
  if (id === ROOT) return null;
  const all = tree.nodes[tree.nodes[id].parent].children;
  return all[all.indexOf(id) + step] ?? null;
}

/** Move number and side of a move. */
export function moveNo(tree: Tree, id: number): { no: number; color: Color } {
  const before = tree.nodes[tree.nodes[id].parent].fen;
  return { no: Number(before.split(" ")[5]), color: turnOf(before) };
}

/** "12. Nf3" or "12… Nf6"; "Start" for the root. */
export function moveLabel(tree: Tree, id: number): string {
  if (id === ROOT) return "Start";
  const { no, color } = moveNo(tree, id);
  return `${no}${color === "white" ? "." : "\u2026"} ${tree.nodes[id].san}`;
}

/** How the rules end the game at this node, if they do. */
export function outcome(tree: Tree, id: number): Replay["over"] {
  const { over } = replay(tree.nodes[id].fen, []);
  if (over) return over;
  // Repetition needs the moves before: same pieces, turn, castling and en passant.
  const place = (n: number) => tree.nodes[n].fen.split(" ").slice(0, 4).join(" ");
  const here = place(id);
  const seen = pathTo(tree, id).filter((n) => place(n) === here).length;
  return seen >= 3 ? { result: "1/2-1/2", reason: "threefold repetition" } : null;
}

// A loaded game keeps its moves as nodes 1..loaded (see treeFrom), whatever is added later.

/**
 * Where the user left the game: the first move of their own on the way to id, and the game
 * position it starts from. Without a game the main line plays that part. Null when id is
 * still on the game.
 */
export function departure(tree: Tree, id: number, loaded: number): { first: number; from: number } | null {
  if (!loaded) {
    // The outermost variation, so that leaving it always reaches the main line.
    let first: number | null = null;
    for (let at = variationStart(tree, id); at !== null; at = variationStart(tree, tree.nodes[at].parent)) first = at;
    return first === null ? null : { first, from: tree.nodes[first].parent };
  }
  if (id <= loaded) return null;
  let first = id;
  while (tree.nodes[first].parent > loaded) first = tree.nodes[first].parent;
  return { first, from: tree.nodes[first].parent };
}

/** Steps back over a move the user added, dropping it unless other moves follow it. */
export function undoMove(tree: Tree, id: number, loaded: number): { tree: Tree; id: number } {
  if (id === ROOT || id <= loaded) return { tree, id };
  const { parent, children } = tree.nodes[id];
  return { tree: children.length ? tree : remove(tree, id), id: parent };
}

/** The game itself: the loaded moves while the main line still starts with them. */
export function gameLine(tree: Tree, loaded: number): number[] {
  const main = mainLine(tree);
  const intact = loaded > 0 && main.length > loaded && main.every((id, i) => i > loaded || id === i);
  return intact ? main.slice(0, loaded + 1) : main;
}
