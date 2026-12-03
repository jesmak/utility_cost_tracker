import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { HomeAssistant } from "../src/hass";
import type { PriceRows } from "../src/prices";
import "../src/utility-price-card";
import type { UtilityPriceCard } from "../src/utility-price-card";

import { site } from "./site";

// 12.20 in Helsinki.
const NOW = Date.parse("2026-12-03T10:20:00Z");
const HOUR = 3_600_000;
const iso = (hour: number) => new Date(Date.parse("2026-12-03T00:00:00Z") + hour * HOUR).toISOString();

/** A day of hourly prices around now, two days predicted after it, and what was predicted of the first 20 hours. */
function rows(energy: (hour: number) => number = (hour) => hour): PriceRows {
    const row = (hour: number) =>
        [iso(hour), iso(hour + 1), { energy: energy(hour), transfer: 5, total: energy(hour) + 5 }] as PriceRows["known"][number];
    return {
        known: Array.from({ length: 24 }, (_, hour) => row(hour)),
        ahead: Array.from({ length: 48 }, (_, hour) => row(24 + hour)),
        predicted: Array.from({ length: 20 }, (_, hour) => [iso(hour), iso(hour + 1), energy(hour) + 6]),
    };
}

function hass(answer: () => PriceRows): HomeAssistant {
    return {
        locale: { language: "en" },
        config: { time_zone: "Europe/Helsinki" },
        callWS: async <T>(message: Record<string, unknown>) => (message.type === "utility_cost_tracker/site" ? site() : answer()) as T,
    };
}

async function show(config: Record<string, unknown> = {}, answer: () => PriceRows = rows): Promise<UtilityPriceCard> {
    const card = document.createElement("utility-price-card") as UtilityPriceCard;
    card.setConfig({ type: "custom:utility-price-card", site: "home", ...config });
    card.hass = hass(answer);
    document.body.append(card);
    await vi.waitFor(() => {
        if (!card.renderRoot.querySelector(".header, .message")?.textContent?.trim()) throw new Error("not read yet");
    });
    await card.updateComplete;
    return card;
}

const all = (card: UtilityPriceCard, selector: string) => [...card.renderRoot.querySelectorAll(selector)];
const text = (card: UtilityPriceCard, selector: string) =>
    card.renderRoot.querySelector(selector)?.textContent?.replace(/\s+/g, " ").trim();

beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
});

afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
});

describe("the price card", () => {
    it("shows the current price, its split, the charts, the match and the tiles", async () => {
        const card = await show();
        expect(text(card, ".current")).toBe("15.00 c/kWh");
        expect(text(card, ".split")).toBe("Energy 10.00 · Transfer 5.00");
        // Six hours back and all that is known ahead, then two days predicted. Each bar has two parts.
        expect(all(card, ".known g")).toHaveLength(20);
        expect(all(card, ".known g.past")).toHaveLength(6);
        expect(all(card, ".known g rect")).toHaveLength(40);
        expect(all(card, ".ahead g")).toHaveLength(48);
        expect(all(card, ".known .predicted")).toHaveLength(1);
        expect(all(card, ".ahead .predicted")).toHaveLength(0);
        expect(text(card, ".line b")).toBe("1.00 c/kWh");
        // The dearest of the known is past midnight, so its day is said.
        expect(all(card, ".tile").map((tile) => tile.textContent?.replace(/\s+/g, " ").trim())).toEqual([
            "Cheapest15.00 c/kWh12:00 PM",
            "Average21.50 c/kWh",
            "Most expensive28.00 c/kWhFri 01:00 AM",
        ]);
        expect(text(card, ".legend")).toContain("Predicted");
    });

    it("leaves out the parts switched off, and the second chart when nothing is predicted", async () => {
        const off = await show({
            show_current: false,
            show_split: false,
            show_match: false,
            show_tiles: false,
            show_prediction: false,
            show_price_legend: false,
        });
        for (const selector of [".now", ".predicted", ".line", ".tile", ".ahead", ".legend"]) {
            expect(all(off, selector)).toHaveLength(0);
        }
        const without = await show({}, () => ({ ...rows(), ahead: [], predicted: [] }));
        expect(all(without, ".ahead, .predicted, .line")).toHaveLength(0);
        expect(text(without, ".legend")).not.toContain("Predicted");
    });

    it("colours whole bars by the thresholds, or splits them in shades of one", async () => {
        const thresholds = [
            { value: 0, color: "green" },
            { value: 20, color: "red" },
        ];
        const whole = await show({ color_by: "thresholds", thresholds });
        expect(all(whole, ".known g rect")).toHaveLength(20);
        expect(all(whole, ".known g rect").at(-1)?.getAttribute("style")).toContain("--red-color");
        expect(text(whole, ".legend")).toMatch(/under 20\s*20 c\/kWh or more/);
        const split = await show({ color_by: "thresholds", thresholds, split_thresholds: true });
        expect(all(split, ".known g rect")).toHaveLength(40);
        expect(all(split, ".known g rect")[0].getAttribute("style")).toContain("color-mix");
    });

    it("judges one element by the thresholds, and leaves the others grey", async () => {
        const card = await show({
            color_by: "thresholds",
            split_thresholds: true,
            grey_others: true,
            threshold_element: "energy",
            thresholds: [
                { value: 0, color: "green" },
                { value: 12, color: "red" },
            ],
        });
        // The first bar is at 06.00 in Helsinki, the hour of 4 for the energy and 9 in all. The last is 23 and 28.
        const colors = (bar: string) => all(card, `.known ${bar} rect`).map((rect) => rect.getAttribute("style"));
        expect(colors("g:first-of-type")[0]).toContain("--secondary-text-color");
        expect(colors("g:first-of-type")[1]).toContain("--green-color");
        // At 12 for the energy, the total 17 has no say.
        expect(colors("g:nth-of-type(8)")[1]).toContain("--green-color");
        expect(colors("g:nth-of-type(9)")[1]).toContain("--red-color");
        expect(text(card, ".legend")).toContain("under 12");
        // The energy's own 10, 16.5 on average, and 23.
        expect(all(card, ".tile").map((tile) => tile.getAttribute("style"))).toEqual([
            "--tint: var(--green-color)",
            "--tint: var(--red-color)",
            "--tint: var(--red-color)",
        ]);
        expect(card.renderRoot.querySelector(".current span")?.getAttribute("style")).toBe("color: var(--green-color)");
        expect((await show()).renderRoot.querySelector(".current span")?.hasAttribute("style")).toBe(false);
        expect(all(await show(), ".tinted")).toHaveLength(0);
    });

    it("cuts the prediction to whole days", async () => {
        // Predicted from 02.00 in Helsinki, so the first day has 22 hours.
        expect(all(await show({ prediction_days: 1 }), ".ahead g")).toHaveLength(22);
        expect(all(await show({ prediction_days: 9 }), ".ahead g")).toHaveLength(48);
    });

    it("switches to the changing price alone, and starts from the one set", async () => {
        const card = await show();
        const [total, changing] = all(card, ".toggle button") as HTMLButtonElement[];
        expect([total, changing].map((button) => button.textContent?.trim())).toEqual(["Total", "Energy"]);
        changing.click();
        await card.updateComplete;
        expect(text(card, ".current")).toBe("10.00 c/kWh");
        expect(all(card, ".split")).toHaveLength(0);
        expect(all(card, ".known g rect")).toHaveLength(20);
        expect(text(card, ".line b")).toBe("1.00 c/kWh");
        total.click();
        await card.updateComplete;
        expect(text(card, ".current")).toBe("15.00 c/kWh");

        const set = await show({ scope: "changing", show_toggle: false });
        expect(all(set, ".toggle")).toHaveLength(0);
        expect(text(set, ".current")).toBe("10.00 c/kWh");
    });

    it("draws a negative price under zero", async () => {
        const card = await show({}, () => rows(() => -2));
        const [transfer, energy] = all(card, ".known g:first-of-type rect");
        const bottom = (rect: Element) => Number(rect.getAttribute("y")) + Number(rect.getAttribute("height"));
        expect(bottom(transfer)).toBeCloseTo(Number(energy.getAttribute("y")));
        expect(Number(energy.getAttribute("height"))).toBeGreaterThan(0);
        expect(all(card, ".grid.zero")).toHaveLength(2);
        // The scale ends where the prices do, not a step further down, and the total of 3 is marked.
        expect(bottom(energy)).toBeCloseTo(100);
        const [net] = all(card, ".known g:first-of-type .net");
        expect(Number(net.getAttribute("y1"))).toBeCloseTo(
            Number(energy.getAttribute("y")) - (3 / 2) * Number(energy.getAttribute("height")),
        );
    });

    it("has a popup of the bar pointed at, with how the prediction differed", async () => {
        const card = await show();
        const plot = card.renderRoot.querySelector<HTMLElement>(".known .plot")!;
        plot.getBoundingClientRect = () => ({ left: 0, width: 200 }) as DOMRect;
        plot.dispatchEvent(new PointerEvent("pointerdown", { clientX: 65, pointerType: "touch" }));
        await card.updateComplete;
        expect(text(card, ".tip")).toContain("12:00 PM–01:00 PM Total15.00");
        expect(text(card, ".tip")).toContain("Predicted16.00 Difference−1.00");
        // A finger lifted leaves it, and a tap elsewhere closes it.
        plot.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "touch" }));
        await card.updateComplete;
        expect(all(card, ".tip")).toHaveLength(1);
        document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true }));
        await card.updateComplete;
        expect(all(card, ".tip")).toHaveLength(0);
    });

    it("leaves the chart out, and the legend with the last chart", async () => {
        const predicted = await show({ show_chart: false });
        expect(all(predicted, ".known")).toHaveLength(0);
        expect(all(predicted, ".ahead")).toHaveLength(1);
        expect(text(predicted, ".legend")).not.toContain("Predicted");
        expect(all(await show({ show_chart: false, show_prediction: false }), ".chart, .legend")).toHaveLength(0);
        // Without a prediction to draw, too.
        expect(all(await show({ show_chart: false }, () => ({ ...rows(), ahead: [] })), ".chart, .legend")).toHaveLength(0);
    });

    it("splits the current price only as the bars are", async () => {
        const thresholds = [{ value: 0, color: "green" }];
        const whole = { color_by: "thresholds", thresholds };
        expect(all(await show(whole), ".split")).toHaveLength(0);
        expect(all(await show({ ...whole, split_thresholds: true }), ".split")).toHaveLength(1);
        expect(all(await show({ ...whole, show_chart: false, show_prediction: false }), ".split")).toHaveLength(1);
    });

    it("says nothing of a prediction for a bar from before the first one", async () => {
        const card = await show({}, () => ({ ...rows(), predicted: rows().predicted.slice(15) }));
        const plot = card.renderRoot.querySelector<HTMLElement>(".known .plot")!;
        plot.getBoundingClientRect = () => ({ left: 0, width: 200 }) as DOMRect;
        for (const [x, predicted] of [
            [65, false],
            [115, true],
        ] as const) {
            plot.dispatchEvent(new PointerEvent("pointermove", { clientX: x, pointerType: "mouse" }));
            await card.updateComplete;
            expect(text(card, ".tip")?.includes("Predicted")).toBe(predicted);
        }
    });

    it("offers the settings of a split only when there is something to split", async () => {
        const editor = document.createElement("utility-price-card-editor");
        editor.hass = hass(rows);
        document.body.append(editor);
        const names = async (more: Record<string, unknown>) => {
            editor.setConfig({ type: "", site: "home", color_by: "thresholds", split_thresholds: true, ...more });
            await vi.waitFor(() => {
                const form = editor.renderRoot.querySelector("ha-form") as unknown as { schema: { name: string }[] };
                if (!form?.schema.some((entry) => entry.name === "threshold_element")) throw new Error("the site isn't read yet");
            });
            await editor.updateComplete;
            const form = editor.renderRoot.querySelector("ha-form") as unknown as {
                schema: { name: string; schema?: { name: string }[] }[];
            };
            const all = form.schema.flatMap((entry) => [entry.name, ...(entry.schema ?? []).map((inner) => inner.name)]);
            return ["show_split", "split_thresholds", "grey_others"].filter((name) => all.includes(name));
        };
        expect(await names({})).toHaveLength(3);
        expect(await names({ scope: "changing" })).toHaveLength(3);
        expect(await names({ scope: "changing", show_toggle: false })).toEqual([]);
        expect(await names({ split_thresholds: false })).toEqual(["split_thresholds"]);
        expect(await names({ show_chart: false, show_prediction: false })).toEqual(["show_split"]);
    });

    it("says when the site has no prices, and refuses settings it can't use", async () => {
        expect(text(await show({}, () => ({ known: [], ahead: [], predicted: [] })), ".message")).toBe(
            "The site has no known prices right now",
        );
        const card = document.createElement("utility-price-card") as UtilityPriceCard;
        for (const bad of [
            { hours_past: -1 },
            { hours_future: "x" },
            { color_by: "mood" },
            { scope: "x" },
            { prediction_days: 0 },
            { thresholds: 5 },
        ]) {
            expect(() => card.setConfig({ type: "custom:utility-price-card", ...bad } as never)).toThrow();
        }
    });
});
