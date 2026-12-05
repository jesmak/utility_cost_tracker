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
            "Most expensive28.00 c/kWhFri 1:00 AM",
        ]);
        expect(text(card, ".legend")).toContain("prediction");
    });

    it("keeps the leading zero of a 24-hour clock", async () => {
        const card = await show();
        card.hass = { ...hass(rows), locale: { language: "fi" } };
        await card.updateComplete;
        expect(all(card, ".tile").at(-1)!.textContent).toContain("pe 01.00");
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
        expect(text(without, ".legend")).not.toContain("prediction");
    });

    it("colours whole bars by the thresholds, or splits them in shades of one", async () => {
        const thresholds = [
            { value: 0, color: "green" },
            { value: 20, color: "red" },
        ];
        const whole = await show({ color_by: "thresholds", thresholds });
        expect(all(whole, ".known g rect")).toHaveLength(20);
        expect(all(whole, ".known g rect").at(-1)?.getAttribute("style")).toContain("--red-color");
        expect(text(whole, ".legend")).toMatch(/^< 20 ?≥ 20 ?prediction$/);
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
        expect(text(card, ".legend")).toContain("< 12");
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

    it("keeps low prices low under the soft max, which higher prices go over", async () => {
        const highest = (card: UtilityPriceCard, chart: string) =>
            Math.min(...all(card, `${chart} g rect`).map((rect) => Number(rect.getAttribute("y"))));
        const flat = () => rows(() => 1);
        const plain = { show_match: false, show_price_legend: false };
        // A total of 6 fills its own scale, and a fifth of one that reaches 30.
        expect(highest(await show(plain, flat), ".known")).toBeCloseTo(0);
        const soft = await show({ ...plain, price_soft_max: 30 }, flat);
        expect(highest(soft, ".known")).toBeCloseTo(80);
        expect(highest(soft, ".ahead")).toBeCloseTo(80);
        expect(highest(await show({ ...plain, price_soft_max: 3 }, flat), ".known")).toBeCloseTo(0);
    });

    it("has a popup of the bar pointed at, with how the prediction differed", async () => {
        const card = await show();
        const plot = card.renderRoot.querySelector<HTMLElement>(".known .plot")!;
        plot.getBoundingClientRect = () => ({ left: 0, width: 200 }) as DOMRect;
        plot.dispatchEvent(new PointerEvent("pointerdown", { clientX: 65, pointerType: "touch" }));
        await card.updateComplete;
        expect(text(card, ".tip")).toContain("12:00 PM–1:00 PM Total15.00");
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
        expect(text(predicted, ".legend")).not.toContain("prediction");
        expect(all(await show({ show_chart: false, show_prediction: false }), ".chart, .legend")).toHaveLength(0);
        // Without a prediction to draw, too.
        expect(all(await show({ show_chart: false }, () => ({ ...rows(), ahead: [] })), ".chart, .legend")).toHaveLength(0);
    });

    it("has the legend on the first chart, whose scale leaves room for it over the bars", async () => {
        const height = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(18);
        const plot = vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(120);
        const width = vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(300);
        try {
            const highest = (card: UtilityPriceCard, chart: string) =>
                Math.min(...all(card, `${chart} g rect`).map((rect) => Number(rect.getAttribute("y"))));
            // 30 at the most in both charts, where their scales would end.
            const card = await show({ show_match: false }, () => rows(() => 25));
            expect(all(card, ".known .legend")).toHaveLength(1);
            expect(all(card, ".ahead .legend")).toHaveLength(0);
            await vi.waitFor(() => expect(highest(card, ".known")).toBeCloseTo(20));
            expect(highest(card, ".ahead")).toBeCloseTo(0);
            const alone = await show({ show_chart: false }, () => rows(() => 25));
            expect(all(alone, ".ahead .legend")).toHaveLength(1);
        } finally {
            height.mockRestore();
            plot.mockRestore();
            width.mockRestore();
        }
    });

    it("leaves out an hour whose label would reach past the chart", async () => {
        // The chart starts at 6 AM and ends at 2 AM, with an hour every third.
        const labels = (card: UtilityPriceCard) => all(card, ".known .axis span").map((label) => label.textContent?.replace(/\s/g, " "));
        expect(labels(await show())).toEqual(["9 AM", "12 PM", "3 PM", "6 PM", "9 PM", "Fri"]);
    });

    it("splits the current price only as the bars are", async () => {
        const thresholds = [{ value: 0, color: "green" }];
        const whole = { color_by: "thresholds", thresholds };
        expect(all(await show(whole), ".split")).toHaveLength(0);
        expect(all(await show({ ...whole, split_thresholds: true }), ".split")).toHaveLength(1);
        expect(all(await show({ ...whole, show_chart: false, show_prediction: false }), ".split")).toHaveLength(1);
    });

    it("starts the prediction with the known prices the chart above leaves out", async () => {
        // Now is in hour 10, and six hours ahead leave out those from 16 to 24.
        const card = await show({ hours_future: 6 });
        expect(all(card, ".known g")).toHaveLength(12);
        expect(all(card, ".ahead g")).toHaveLength(8 + 48);
        expect(all(card, ".ahead g.guess")).toHaveLength(48);
        expect(all(card, ".ahead .boundary")).toHaveLength(1);
        // Predicted up to hour 20, so the line goes on over the first of them.
        expect(all(card, ".ahead .predicted")).toHaveLength(1);
        expect(all(await show({ hours_future: 6, show_match: false }), ".ahead .predicted")).toHaveLength(0);
        // The days are counted from the chart's start, at 18.00 on the 3rd in Helsinki.
        const short = await show({ hours_future: 6, prediction_days: 2 });
        expect(all(short, ".ahead g")).toHaveLength(6 + 24);
        expect(all(short, ".ahead g.guess")).toHaveLength(22);
        expect(all(await show(), ".boundary")).toHaveLength(0);
        // Without a prediction the known prices left out are all it has, and it isn't called one.
        const alone = await show({ hours_future: 6 }, () => ({ ...rows(), ahead: [] }));
        expect(all(alone, ".ahead g")).toHaveLength(8);
        expect(all(alone, ".boundary, .guess")).toHaveLength(0);
        expect(text(alone, ".ahead .line")).not.toContain("Prediction");
    });

    it("starts the prediction where it is set to", async () => {
        const bars = async (config: Record<string, unknown>) => {
            const card = await show({ hours_future: 6, ...config });
            return [all(card, ".ahead g:not(.guess)").length, all(card, ".ahead g.guess").length];
        };
        expect(await bars({ prediction_start: "known_end" })).toEqual([0, 48]);
        expect(await bars({ prediction_start: "chart_end" })).toEqual([8, 48]);
        expect(await bars({ prediction_start: "now" })).toEqual([14, 48]);
        // What was predicted of the known prices, up to hour 20, in their place.
        expect(await bars({ prediction_start: "now", show_known_prices: false })).toEqual([0, 10 + 48]);
        // The known prices' setting is of no account elsewhere.
        expect(await bars({ prediction_start: "chart_end", show_known_prices: false })).toEqual([8, 48]);
        // Without the chart above, it can't start from its end.
        expect(await bars({ show_chart: false })).toEqual([0, 48]);
        expect(await bars({ show_chart: false, prediction_start: "chart_end" })).toEqual([0, 48]);
        expect(await bars({ show_chart: false, prediction_start: "now" })).toEqual([14, 48]);
    });

    it("says when the known prices have ended, and starts the prediction now whatever is set", async () => {
        vi.setSystemTime(Date.parse("2026-12-04T09:20:00Z"));
        const late = () => {
            const answer = rows();
            return { ...answer, ahead: answer.ahead.filter(([, end]) => Date.parse(end) > Date.now()) };
        };
        for (const prediction_start of ["known_end", "now", "chart_end"]) {
            const card = await show({ prediction_start }, late);
            expect(text(card, ".ended")).toContain("Known prices ended on");
            expect(all(card, ".known")).toHaveLength(0);
            expect(all(card, ".ahead g.guess")).toHaveLength(39);
            expect(all(card, ".boundary")).toHaveLength(0);
            card.remove();
        }
        // The hours back still have some.
        const card = await show({ hours_past: 12 }, late);
        expect(all(card, ".known g.past")).toHaveLength(3);
        expect(all(card, ".ended")).toHaveLength(1);
        expect(all(await show({ show_prediction: false }, late), ".ended")).toHaveLength(1);
    });

    it("names a known price in the prediction's chart as known", async () => {
        const card = await show({ hours_future: 6 });
        const plot = card.renderRoot.querySelector<HTMLElement>(".ahead .plot")!;
        plot.getBoundingClientRect = () => ({ left: 0, width: 56 }) as DOMRect;
        for (const [x, label] of [
            [1.5, "Total"],
            [20, "Prediction"],
        ] as const) {
            plot.dispatchEvent(new PointerEvent("pointermove", { clientX: x, pointerType: "mouse" }));
            await card.updateComplete;
            expect(text(card, ".tip")).toContain(label);
            expect(text(card, ".tip")?.includes("Predicted")).toBe(label === "Total");
        }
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

    it("offers a start the prediction can have, and leaves the default out", async () => {
        const editor = document.createElement("utility-price-card-editor");
        editor.hass = hass(rows);
        document.body.append(editor);
        type Form = HTMLElement & { data: Record<string, unknown>; schema: { name: string; selector?: never }[] };
        const form = async (config: Record<string, unknown>) => {
            editor.setConfig({ type: "", site: "home", ...config });
            await editor.updateComplete;
            return editor.renderRoot.querySelector<Form>("ha-form")!;
        };
        const saved = async (config: Record<string, unknown>, change: Record<string, unknown>) => {
            const element = await form(config);
            const heard = new Promise<Record<string, unknown>>((resolve) =>
                editor.addEventListener("config-changed", (event) => resolve((event as CustomEvent).detail.config), { once: true }),
            );
            element.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { ...element.data, ...change } } }));
            return heard;
        };
        const starts = async (config: Record<string, unknown>) =>
            JSON.stringify((await form(config)).schema.find((entry) => entry.name === "prediction_start")?.selector);
        expect(await starts({})).toContain("chart_end");
        expect(await starts({ show_chart: false })).not.toContain("chart_end");
        expect((await form({})).data.prediction_start).toBe("chart_end");
        expect((await form({ show_chart: false })).data.prediction_start).toBe("known_end");
        const offersKnown = async (config: Record<string, unknown>) =>
            (await form(config)).schema.some((entry) => entry.name === "show_known_prices");
        expect(await offersKnown({ prediction_start: "now" })).toBe(true);
        expect(await offersKnown({})).toBe(false);
        expect(await saved({}, { prediction_start: "now" })).toHaveProperty("prediction_start", "now");
        expect(await saved({ prediction_start: "now" }, { prediction_start: "chart_end" })).not.toHaveProperty("prediction_start");
        // Switching the chart changes the default, and must not leave the old one behind as a choice.
        expect(await saved({}, { show_chart: false })).not.toHaveProperty("prediction_start");
        expect(await saved({ show_chart: false }, { show_chart: true })).not.toHaveProperty("prediction_start");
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
            { price_soft_max: 0 },
            { prediction_start: "noon" },
            { thresholds: 5 },
        ]) {
            expect(() => card.setConfig({ type: "custom:utility-price-card", ...bad } as never)).toThrow();
        }
    });
});
