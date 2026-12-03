import { describe, expect, it } from "vitest";

import { labelFits } from "../src/plot";

describe("an axis label", () => {
    it("fits where its half, by its characters, is inside both edges of the narrowest chart", () => {
        // 254 px at the narrowest, where two digits are some 12 px and "12 PM" some 30.
        expect(labelFits(7 / 254, "18")).toBe(true);
        expect(labelFits(5 / 254, "18")).toBe(false);
        expect(labelFits(1 - 5 / 254, "18")).toBe(false);
        expect(labelFits(17 / 254, "12 PM")).toBe(true);
        expect(labelFits(14 / 254, "12 PM")).toBe(false);
    });
});
