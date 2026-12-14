import { describe, expect, it } from "vitest";

import { drawnScale, labelFits } from "../src/plot";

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

describe("the scale a card is drawn at", () => {
    const card = (own: number, drawn: number) => {
        const element = document.createElement("div");
        element.style.width = `${own}px`;
        Object.defineProperty(element, "offsetWidth", { value: Math.round(own) });
        element.getBoundingClientRect = () => ({ width: drawn }) as DOMRect;
        document.body.append(element);
        return element;
    };

    it("is 1 at a width of part pixels, and follows a dialog that slides in scaled", () => {
        expect(drawnScale(card(499.25, 499.25))).toBe(1);
        expect(drawnScale(card(400, 380))).toBeCloseTo(0.95);
    });
});
