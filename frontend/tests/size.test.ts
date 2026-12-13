import { describe, expect, it } from "vitest";

import { spread, tightened } from "../src/size";

describe("the room whole rows leave over in a card without a chart", () => {
    it("goes around the bill's lines first, and to the gaps once the lines have their most", () => {
        expect(spread(40, 10, 4)).toEqual({ line: 4, gap: 0 });
        expect(spread(60, 2, 4)).toEqual({ line: 16, gap: 7 });
        expect(spread(60, 0, 1)).toEqual({ line: 0, gap: 12 });
    });

    it("never makes the bill taller than its room, and takes nothing from a card that is too low", () => {
        expect(spread(41, 9, 4).line * 9).toBeLessThanOrEqual(41);
        expect(spread(-5, 9, 4)).toEqual({ line: 0, gap: 0 });
    });
});

describe("a bill's lines", () => {
    it("give up no more than they have to spare, and nothing when the bill would scroll anyway", () => {
        expect(tightened(255, 255, 10)).toBe(0);
        expect(tightened(255, 250, 10)).toBe(0.5);
        expect(tightened(280, 250, 10)).toBe(3);
        expect(tightened(281, 250, 10)).toBe(0);
        expect(tightened(255, Infinity, 10)).toBe(0);
    });
});
