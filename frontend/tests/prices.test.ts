import { describe, expect, it } from "vitest";

import {
    HOUR_MS,
    changingOnly,
    hasBoth,
    matched,
    medianPrice,
    meanMiss,
    priceDigits,
    range,
    readPrices,
    shade,
    slotAt,
    sortedThresholds,
    stretchSteps,
    stretches,
    thresholdColor,
} from "../src/prices";
import type { PriceRows } from "../src/prices";

import { site } from "./site";

const START = Date.parse("2026-12-03T10:00:00Z");
const at = (hours: number) => new Date(START + hours * HOUR_MS).toISOString();

/** Quarter-hour prices for `hours` hours, the energy's price by its quarter, with 5 of transfer. */
function rows(hours: number, energy: (quarter: number) => number, more: Partial<PriceRows> = {}): PriceRows {
    const known = Array.from({ length: hours * 4 }, (_, quarter) => {
        const price = energy(quarter);
        return [at(quarter / 4), at((quarter + 1) / 4), { energy: price, transfer: 5, total: price + 5 }] as PriceRows["known"][number];
    });
    return { known, ahead: [], predicted: [], ...more };
}

describe("the prices read", () => {
    it("have the elements a price sensor moves on top, and leave out those without a price per unit", () => {
        const prices = readPrices(
            { ...site(), elements: [...site().elements, { id: "fees", name: "Fees", tax: 0 }] },
            rows(1, () => 7),
        );
        expect(prices.parts.map((part) => part.id)).toEqual(["energy", "transfer"]);
        expect(prices.stacked.map((part) => part.id)).toEqual(["transfer", "energy"]);
    });

    it("are what is paid on a site that sells, where the predicted total is of something else", () => {
        const selling = {
            ...site(),
            utility: "electricity_production",
            elements: [
                { id: "sold", name: "Sold", tax: 0, income: true },
                { id: "transfer", name: "Transfer", tax: 0 },
            ],
        };
        const prices = readPrices(selling, {
            known: [[at(0), at(1), { sold: 4, transfer: 1, total: 1 }]],
            ahead: [],
            predicted: [[at(0), at(1), 1]],
        });
        expect(prices.known[0].total).toBe(4);
        expect(prices.known[0].whole).toBe(4);
        expect(prices.parts.map((part) => part.id)).toEqual(["sold"]);
        expect(prices.predicted).toEqual([]);
    });
});

describe("the range", () => {
    const known = readPrices(
        site(),
        rows(24, () => 7),
    ).known;

    it("is whole hours back from the current one, to the end of what is known", () => {
        expect(range(known, START + 10.6 * HOUR_MS, 6, undefined, undefined)).toEqual({
            from: START + 4 * HOUR_MS,
            to: START + 24 * HOUR_MS,
        });
    });

    it("stays within what is known", () => {
        expect(range(known, START + 2 * HOUR_MS, 6, 40, undefined)).toEqual({ from: START, to: START + 24 * HOUR_MS });
    });

    it("has the current hour when no hours are asked, and when the known prices have ended", () => {
        expect(range(known, START + 2 * HOUR_MS, 0, 0, undefined)).toEqual({ from: START + 2 * HOUR_MS, to: START + 3 * HOUR_MS });
        expect(range(known, START + 30 * HOUR_MS, 0, undefined, undefined)).toEqual({
            from: START + 30 * HOUR_MS,
            to: START + 31 * HOUR_MS,
        });
    });

    it("is whole hours of a zone that is half an hour off", () => {
        // 10.40 UTC is 16.10 in India, where the hour began at 10.30 UTC.
        expect(range(known, START + (2 / 3) * HOUR_MS, 0, 1, "Asia/Kolkata")).toEqual({
            from: START + HOUR_MS / 2,
            to: START + 1.5 * HOUR_MS,
        });
    });

    it("starts from the current slot's start when it is longer than an hour", () => {
        const days = [0, 24, 48].map((hour) => ({
            start: START + hour * HOUR_MS,
            end: START + (hour + 24) * HOUR_MS,
            total: 1,
            whole: 1,
            prices: {},
        }));
        expect(range(days, START + 30 * HOUR_MS, 24, undefined, undefined)).toEqual({ from: START, to: START + 72 * HOUR_MS });
    });
});

describe("the match", () => {
    const prices = readPrices(
        site(),
        rows(2, (quarter) => [4, 6, 8, 10, 7, 7, 7, 7][quarter], {
            predicted: [
                [at(0), at(1), 13],
                [at(1), at(2), 9],
                [at(2), at(3), 20],
            ],
        }),
    );

    it("has only predictions of known prices, cut to the range", () => {
        expect(matched(prices, START + HOUR_MS / 2, START + 24 * HOUR_MS)).toEqual([
            { start: START + HOUR_MS / 2, end: START + HOUR_MS, total: 13 },
            { start: START + HOUR_MS, end: START + 2 * HOUR_MS, total: 9 },
        ]);
    });

    it("is off by each prediction against the mean of its quarters", () => {
        // The first hour's mean is 7 + 5 = 12, predicted 13. The second's is 12, predicted 9.
        expect(meanMiss(prices, START, START + 2 * HOUR_MS)).toBeCloseTo(2);
        expect(meanMiss({ ...prices, predicted: [] }, START, START + 2 * HOUR_MS)).toBeUndefined();
    });
});

describe("the changing price", () => {
    const prices = readPrices(
        site(),
        rows(1, () => 7, {
            predicted: [
                [at(0), at(1), 13],
                [at(1), at(2), 9],
            ],
        }),
    );

    it("is the elements a price sensor moves, with the others taken off what was predicted", () => {
        const changing = changingOnly(prices);
        expect(changing.parts.map((part) => part.id)).toEqual(["energy"]);
        expect(changing.known[0].total).toBe(7);
        expect(changing.known[0].whole).toBe(12);
        expect(changing.predicted.map((prediction) => prediction.total)).toEqual([8]);
        expect(meanMiss(changing, START, START + HOUR_MS)).toBeCloseTo(meanMiss(prices, START, START + HOUR_MS)!);
    });

    it("differs only on a site with other elements too", () => {
        expect(hasBoth(prices)).toBe(true);
        expect(hasBoth(changingOnly(prices))).toBe(false);
    });
});

describe("the cheapest and the most expensive stretch", () => {
    const slots = (energy: number[]) =>
        readPrices(
            site(),
            rows(energy.length / 4, (quarter) => energy[quarter]),
        ).known;
    const known = slots([1, 9, 4, 6, 5, 5, 2, 5]);
    const minutes = (count: number) => (count * HOUR_MS) / 60;

    it("are the slots in a row with the lowest and the highest mean", () => {
        const { cheapest, dearest } = stretches(known, minutes(30));
        expect([cheapest!.start, cheapest!.end]).toEqual([START + minutes(75), START + minutes(105)]);
        expect(cheapest!.mean).toBeCloseTo(8.5);
        expect(dearest!.start).toBe(START + minutes(15));
        expect(dearest!.mean).toBeCloseTo(11.5);
    });

    it("are the first of those alike, and none when the slots don't last as long", () => {
        expect(stretches(slots([3, 3, 3, 3]), minutes(30)).dearest!.start).toBe(START);
        expect(stretches(known, minutes(150))).toEqual({});
        expect(stretches([], minutes(15))).toEqual({});
    });

    it("don't reach over a gap in the prices", () => {
        const { cheapest } = stretches([...known.slice(0, 2), ...known.slice(3)], minutes(45));
        expect(cheapest!.start).toBeGreaterThanOrEqual(START + minutes(45));
    });

    it("can be looked for at the lengths whole slots make", () => {
        expect(stretchSteps(known)).toEqual([15, 30, 45, 60, 90, 120]);
        const hourly = known.filter((_, index) => index % 4 === 0).map((slot) => ({ ...slot, end: slot.start + HOUR_MS }));
        expect(stretchSteps(hourly)).toEqual([60, 120]);
        // A price of a day has the day alone.
        expect(stretchSteps([{ ...known[0], end: START + 24 * HOUR_MS }])).toEqual([1440]);
        expect(stretchSteps([])).toEqual([]);
    });

    it("has the median by time, between two when it falls there", () => {
        const price = (slot: { total: number }) => slot.total;
        expect(medianPrice(known, price)).toBe(10);
        expect(medianPrice(slots([1, 2, 4, 9]), price)).toBe(8);
        // A long slot weighs by its length.
        expect(medianPrice([{ ...known[0], end: START + 3 * HOUR_MS }, ...known.slice(1)], price)).toBe(6);
    });
});

describe("the colours", () => {
    const sorted = sortedThresholds([
        { value: 17, color: "red" },
        { value: 0, color: "#00ff00" },
        { value: 12, color: "light-blue" },
    ]);

    it("are the highest threshold's that the price reaches, and the lowest's under them all", () => {
        expect([-3, 0, 12, 16.9, 17].map((price) => thresholdColor(sorted, price))).toEqual([
            "#00ff00",
            "#00ff00",
            "var(--light-blue-color)",
            "var(--light-blue-color)",
            "var(--red-color)",
        ]);
        expect(thresholdColor([], 5)).toBe("var(--primary-color)");
    });

    it("skip thresholds without a number and shade the elements after the first", () => {
        expect(sortedThresholds([{ value: undefined as unknown as number, color: "red" }])).toEqual([]);
        expect(shade("red", 0)).toBe("red");
        expect(shade("red", 1)).toContain("60%");
    });
});

it("tells small prices apart by more decimals", () => {
    const slot = (total: number) => [{ start: 0, end: 1, total, whole: total, prices: {} }];
    expect([0.12, 1.3, 12, -20].map((total) => priceDigits(slot(total)))).toEqual([4, 3, 2, 2]);
});

it("finds no slot at the moment the last one ends", () => {
    const slots = [{ start: 0, end: 1, total: 1, whole: 1, prices: {} }];
    expect(slotAt(slots, 0)).toBe(slots[0]);
    expect(slotAt(slots, 1)).toBeUndefined();
});
