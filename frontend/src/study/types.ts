/** One line to learn. The first line of a side is the main one, the others are alternatives. */
export interface LineText {
  name: string;
  /** When this line comes up, or why to choose it. */
  about: string;
  /**
   * Moves in SAN with comments in braces: "e4 {Takes the centre.} e5". A move without a
   * comment borrows the one written for the same position in another line of the opening.
   */
  moves: string;
  /** What to aim for once the line ends. */
  plan: string;
}

export interface OpeningText {
  id: string;
  name: string;
  /** The moves that define it, as shown in the list. */
  start: string;
  idea: string;
  /** A defence is Black's choice: "with it" is Black and "against it" is White. */
  defence?: true;
  /** The lines for White. */
  white: LineText[];
  /** The lines for Black. */
  black: LineText[];
}
