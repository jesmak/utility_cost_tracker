import { describe, expect, it } from "vitest";

import { add, atRate, averagePrice, emptyLedger, listed, shown } from "../src/cost";
import type { Options } from "../src/cost";

import { ledger, site } from "./site";

const MONTH = ledger({ spot: 40, margin: 2, monthly: 3, transfer: 20, basic: 10 }, 500);
const options = (changes: Partial<Options> = {}): Options => ({ tax: "included", positive: "costs", hidden: [], picked: [], ...changes });

describe("the bill shown", () => {
    it("has tax in every price by default", () => {
        const bill = shown(site(), MONTH, "month", options());
        expect(bill.elements.map((element) => [element.element.id, element.value])).toEqual([
            ["energy", expect.closeTo(45 * 1.255)],
            ["transfer", expect.closeTo(30 * 1.255)],
        ]);
        expect(bill.elements[0].items.map((item) => item.value)).toEqual([40, 2, 3].map((value) => expect.closeTo(value * 1.255)));
        expect(bill.beforeTax).toBeCloseTo(75);
        expect(bill.tax).toBeCloseTo(75 * 0.255);
        expect(bill.total).toBeCloseTo(75 * 1.255);
    });

    it("with tax on its own row has prices before tax and a total with it", () => {
        const bill = shown(site(), MONTH, "month", options({ tax: "separate" }));
        expect(bill.elements[0].value).toBeCloseTo(45);
        expect(bill.elements[0].items[0].value).toBeCloseTo(40);
        expect(bill.total).toBeCloseTo(75 * 1.255);
    });

    it("with tax left out is before tax throughout, the bar's segments too", () => {
        const bill = shown(site(), MONTH, "month", options({ tax: "none" }));
        expect(bill.total).toBeCloseTo(75);
        expect(bill.segments.map((segment) => segment.value)).toEqual([expect.closeTo(45), expect.closeTo(30)]);
    });

    it("leaves a fixed fee out of a period shorter than its own", () => {
        const bill = shown(site(), MONTH, "day", options({ tax: "none" }));
        expect(bill.elements[0].items.map((item) => item.item.id)).toEqual(["spot", "margin"]);
        expect(bill.total).toBeCloseTo(62);
    });

    it("leaves a hidden element out of the total, and the others keep their colours", () => {
        const all = shown(site(), MONTH, "month", options());
        const bill = shown(site(), MONTH, "month", options({ tax: "none", hidden: ["energy"] }));
        expect(bill.elements.map((element) => element.element.id)).toEqual(["transfer"]);
        expect(bill.total).toBeCloseTo(30);
        expect(bill.elements[0].color).toBe(all.elements[1].color);
    });

    it("gives a picked item a segment and a colour of its own, after the rest of its element", () => {
        const bill = shown(site(), MONTH, "month", options({ tax: "none", picked: ["spot", "basic"] }));
        expect(bill.segments.map((segment) => [segment.name, segment.value])).toEqual([
            ["Energy", expect.closeTo(5)],
            ["Spot price", expect.closeTo(40)],
            ["Transfer", expect.closeTo(20)],
            ["Basic fee", expect.closeTo(10)],
        ]);
        expect(bill.segments[1].color).not.toBe(bill.segments[0].color);
        expect(bill.elements[0].items.map((item) => item.color !== undefined)).toEqual([true, false, false]);
    });

    it("gives an element the colour picked for it, a named one from the theme, and its picked items a shade of that", () => {
        const plain = shown(site(), MONTH, "month", options({ picked: ["spot"] }));
        const bill = shown(site(), MONTH, "month", options({ picked: ["spot"], colors: { energy: "teal", transfer: "#123456" } }));
        expect(bill.elements.map((element) => element.color)).toEqual(["var(--teal-color)", "#123456"]);
        expect(bill.elements[0].items[0].color).toContain("var(--teal-color)");
        // An element without a picked colour keeps the one of its place.
        const one = shown(site(), MONTH, "month", options({ colors: { energy: "teal" } }));
        expect(one.elements[1].color).toBe(plain.elements[1].color);
        const none = shown(site(), MONTH, "month", options({ colors: { energy: "default" } }));
        expect(none.elements[0].color).toBe(plain.elements[0].color);
    });

    it("gives two picked items of one element different colours", () => {
        const bill = shown(site(), MONTH, "month", options({ picked: ["spot", "margin"] }));
        const [spot, margin] = bill.elements[0].items;
        expect(spot.color).toBeDefined();
        expect(margin.color).toBeDefined();
        expect(spot.color).not.toBe(margin.color);
    });

    it("draws a credit as nothing in a bar, and still counts it in the total", () => {
        const bill = shown(site(), ledger({ spot: -4, transfer: 20 }), "month", options({ tax: "none" }));
        expect(bill.segments[0].value).toBe(0);
        expect(bill.total).toBeCloseTo(16);
    });

    it("lists all of an element's lines, only the picked ones, or none", () => {
        const [energy] = shown(site(), MONTH, "month", options({ picked: ["margin"] })).elements;
        expect(listed(energy, "all").map((item) => item.item.id)).toEqual(["spot", "margin", "monthly"]);
        expect(listed(energy, "picked").map((item) => item.item.id)).toEqual(["margin"]);
        expect(listed(energy, "none")).toEqual([]);
    });
});

it("the rest at the days' rate takes a daily fee by the days to start, and no longer fee", () => {
    const daily = { ...site().items[2], id: "daily", fee_period: "day" as const };
    const home = { ...site(), items: [...site().items, daily] };
    // 14 days that held a month's first day: 28 in usage, the month's fee of 3, and 14 daily fees of 0.5.
    const days = ledger({ spot: 28, monthly: 3, daily: 7 }, 280);
    // Five and a half days are left, five of them still to start.
    const rest = atRate(home, days, 5.5 / 14, 5 / 14);
    expect(rest.items.spot.amount).toBeCloseTo(11);
    expect(rest.items.spot.tax).toBeCloseTo(11 * 0.255);
    expect(rest.items.monthly).toEqual({ amount: 0, tax: 0 });
    expect(rest.items.daily.amount).toBeCloseTo(2.5);
    expect(rest.consumption).toBeCloseTo(110);
});

it("lists what removed items cost under an element of their own, only in a period that has any", () => {
    const removed = [{ id: "old", name: "Old fee", cost_statistic: "", tax_statistic: "" }];
    const bill = shown({ ...site(), removed }, add(ledger({ old: 5 }), MONTH), "month", options({ tax: "none", removed: "Removed items" }));
    expect(bill.elements.at(-1)).toMatchObject({ element: { name: "Removed items" }, value: 5 });
    expect(bill.elements.at(-1)!.items.map((item) => item.item.name)).toEqual(["Old fee"]);
    expect(bill.total).toBe(80);
    // Left out of the average, as a removed item may have been a fee.
    expect(averagePrice(site(), bill, 500)).toBeCloseTo(12.4);
    expect(shown({ ...site(), removed }, MONTH, "month", options({ tax: "none" })).elements).toHaveLength(2);
});

it("the average price is in the price unit without the fixed fees, and there is none without consumption", () => {
    // 62 of the month's 75 follow the consumption of 500.
    const bill = shown(site(), MONTH, "month", options({ tax: "none" }));
    expect(averagePrice(site(), bill, 500)).toBeCloseTo(12.4);
    expect(averagePrice(site(), bill, 0)).toBeUndefined();
});

it("ledgers add up, a part of one too", () => {
    const sum = add(add(emptyLedger(), ledger({ spot: 10 }, 4)), ledger({ spot: 2, margin: 1 }, 2), 0.5);
    expect(sum.items.spot.amount).toBeCloseTo(11);
    expect(sum.items.margin.tax).toBeCloseTo(0.1275);
    expect(sum.consumption).toBeCloseTo(5);
});

/** The made-up home selling what its panels make: sold energy as income, untaxed, read from a meter of its own. */
function selling(utility = "electricity") {
    const home = site();
    home.utility = utility;
    home.elements.push({ id: "sold", name: "Sold energy", tax: 0, income: true });
    home.items.push({ ...home.items[0], id: "sold", element: "sold", name: "Spot price less commission" });
    return home;
}

const SOLD = { ...ledger({ spot: 40, margin: 2, monthly: 3, transfer: 20, basic: 10 }, 500), consumption: 500 };
SOLD.items.sold = { amount: 15, tax: 0 };

describe("income", () => {
    it("is subtracted when costs count up, last in the bill and under zero", () => {
        const bill = shown(selling(), SOLD, "month", options({ tax: "none" }));
        expect(bill.elements.map((element) => [element.element.id, element.sign, element.value])).toEqual([
            ["energy", 1, expect.closeTo(45)],
            ["transfer", 1, expect.closeTo(30)],
            ["sold", -1, expect.closeTo(-15)],
        ]);
        expect(bill.elements[2].items[0].value).toBeCloseTo(-15);
        expect(bill.total).toBeCloseTo(60);
        expect(bill.segments.map((segment) => segment.name)).toEqual(["Energy", "Transfer"]);
        expect(bill.against.map((segment) => [segment.name, segment.value])).toEqual([["Sold energy", expect.closeTo(15)]]);
    });

    it("counts up first when it is the positive side, and the costs are subtracted", () => {
        const bill = shown(selling(), SOLD, "month", options({ tax: "none", positive: "income" }));
        expect(bill.elements.map((element) => [element.element.id, element.value])).toEqual([
            ["sold", expect.closeTo(15)],
            ["energy", expect.closeTo(-45)],
            ["transfer", expect.closeTo(-30)],
        ]);
        expect(bill.total).toBeCloseTo(-60);
        expect(bill.segments.map((segment) => segment.name)).toEqual(["Sold energy"]);
        expect(bill.against.map((segment) => segment.name)).toEqual(["Energy", "Transfer"]);
    });

    it("subtracts its tax from the bill's, at its own rate", () => {
        const home = selling();
        home.elements[2].tax = 25.5;
        const taxed = { ...SOLD, items: { ...SOLD.items, sold: { amount: 15, tax: 15 * 0.255 } } };
        const bill = shown(home, taxed, "month", options());
        expect(bill.tax).toBeCloseTo((75 - 15) * 0.255);
        expect(bill.total).toBeCloseTo((75 - 15) * 1.255);
    });

    it("is left out of the average price paid, and is the average on a site that sells", () => {
        const consumer = selling();
        expect(averagePrice(consumer, shown(consumer, SOLD, "month", options({ tax: "none" })), 500)).toBeCloseTo((62 / 500) * 100);
        const producer = selling("electricity_production");
        expect(averagePrice(producer, shown(producer, SOLD, "month", options({ tax: "none", positive: "income" })), 500)).toBeCloseTo(
            (15 / 500) * 100,
        );
    });

    it("has a colour of its own, and leaves the costs their colours in turn", () => {
        const home = selling();
        home.elements.splice(0, 0, home.elements.pop()!);
        const bill = shown(home, SOLD, "month", options());
        const colors = Object.fromEntries(bill.elements.map((element) => [element.element.id, element.color]));
        expect(colors.sold).toContain("--utility-cost-income-color");
        expect(colors.energy).toContain("--utility-cost-color-1");
        expect(colors.transfer).toContain("--utility-cost-color-2");
    });

    it("leaves a site without income with nothing against it", () => {
        expect(shown(site(), MONTH, "month", options()).against).toEqual([]);
    });
});
