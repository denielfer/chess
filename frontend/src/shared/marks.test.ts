import { describe, expect, it } from "vitest";
import { arrow, centre } from "./arrowShape";
import { shortScore } from "./score";

const near = (p: number[], q: number[]) => p.forEach((n, i) => expect(n).toBeCloseTo(q[i], 5));

describe("arrows", () => {
  it("follows the orientation", () => {
    expect(centre("a1", "white")).toEqual([0.5, 7.5]);
    expect(centre("a1", "black")).toEqual([7.5, 0.5]);
  });
  it("draws a straight arrow that ends at the centre of the square", () => {
    const { shaft, head } = arrow("e2", "e4", "white", 0.2);
    expect(shaft).toHaveLength(2);
    near(shaft[0], [4.5, 6.2]);
    near(head[1], [4.5, 4.5]);
  });
  it("draws every knight move as an L, long leg first", () => {
    for (const to of ["c5", "e5", "f4", "f2", "e1", "c1", "b2", "b4"]) {
      for (const side of ["white", "black"] as const) {
        const { shaft, head } = arrow("d3", to, side, 0.2);
        expect(shaft).toHaveLength(3);
        const a = centre("d3", side);
        const corner = shaft[1];
        expect(Math.hypot(corner[0] - a[0], corner[1] - a[1])).toBeCloseTo(2, 5);
        const b = centre(to, side);
        expect(Math.hypot(corner[0] - b[0], corner[1] - b[1])).toBeCloseTo(1, 5);
        near(head[1], b);
      }
    }
    expect(arrow("d3", "f5", "white", 0.2).shaft).toHaveLength(2);
    expect(arrow("a1", "b1", "white", 0.2).shaft).toHaveLength(2);
  });
});

describe("shortScore", () => {
  it("fits the bar", () => {
    const text = (cp: number, mate = 0) => shortScore({ cp, mate });
    expect([text(34), text(-120), text(2), text(-3), text(994), text(995), text(-1534)])
      .toEqual(["+0.3", "\u22121.2", "0.0", "0.0", "+9.9", "+10", "\u221215"]);
    expect([text(0, 3), text(0, -12), text(32000)]).toEqual(["M3", "M12", "#"]);
  });
});
