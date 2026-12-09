import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { HomeAssistant } from "../src/hass";
import "../src/utility-cost-card";
import type { UtilityCostCard } from "../src/utility-cost-card";

import { site as exampleSite } from "./site";

/** A site that follows days and months, with a month of 59 and 20 in usage and fees of 3 and 10, all before tax. */
function site() {
    const amount = (value: number) => ({ amount: value, tax: value * 0.255 });
    return {
        ...exampleSite(),
        since: new Date(Date.now() - 400 * 86_400_000).toISOString(),
        periods: {
            day: { start: "", consumption: 20, items: { spot: amount(2), transfer: amount(1) } },
            month: {
                start: "",
                consumption: 500,
                items: { spot: amount(59), monthly: amount(3), transfer: amount(20), basic: amount(10) },
            },
        },
    };
}

interface Asked {
    type: string;
    [key: string]: unknown;
}

function hass(asked: Asked[] = [], answer: () => unknown = site): HomeAssistant {
    return {
        locale: { language: "en" },
        config: { time_zone: "Europe/Helsinki" },
        callWS: async <T>(message: Record<string, unknown>) => {
            asked.push(message as Asked);
            return (message.type === "utility_cost_tracker/site" ? answer() : {}) as T;
        },
    };
}

/** A recorder where the month before is whole in the history, and cost 30 an item. */
function monthBefore(): HomeAssistant {
    return {
        ...hass(),
        callWS: async <T>(message: Record<string, unknown>) =>
            (message.type === "utility_cost_tracker/site"
                ? site()
                : {
                      "utility_cost_tracker:home_spot_cost": [
                          {
                              start: Date.parse(message.start_time as string),
                              end: Date.parse(message.start_time as string) + 1,
                              change: 30,
                          },
                      ],
                  }) as T,
    };
}

/** A recorder where the site consumed an amount in the first day of whatever is asked, and nothing since. */
function consumed(change: number, unit = "kWh"): HomeAssistant {
    return {
        ...hass(),
        callWS: async <T>(message: Record<string, unknown>) =>
            (message.type === "utility_cost_tracker/site"
                ? { ...site(), unit }
                : {
                      "utility_cost_tracker:home_consumption": [
                          {
                              start: Date.parse(message.start_time as string),
                              end: Date.parse(message.start_time as string) + 24 * 3_600_000,
                              change,
                              sum: change,
                          },
                      ],
                  }) as T,
    };
}

async function card(config: Record<string, unknown> = {}, from = hass()): Promise<UtilityCostCard> {
    const element = document.createElement("utility-cost-card") as UtilityCostCard;
    element.setConfig({ type: "custom:utility-cost-card", site: "home", ...config } as never);
    element.hass = from;
    document.body.append(element);
    await settled(element);
    return element;
}

/** The card reads in the background, so it is given a few turns to finish and draw. */
async function settled(element: UtilityCostCard): Promise<void> {
    for (let turn = 0; turn < 5; turn++) {
        await new Promise((resolve) => setTimeout(resolve));
        await element.updateComplete;
    }
}

const text = (element: Element, selector: string) => element.shadowRoot!.querySelector(selector)?.textContent?.replace(/\s+/g, " ").trim();
/** Each matching row as its cells' texts, joined by a space. */
const rows = (element: Element, selector: string) =>
    [...element.shadowRoot!.querySelectorAll(selector)].map((row) =>
        [...row.children]
            .filter((cell) => !cell.hasAttribute("data-room"))
            .map((cell) => cell.textContent?.replace(/\s+/g, " ").trim())
            .join(" "),
    );
const all = (element: Element, selector: string) => [...element.shadowRoot!.querySelectorAll<HTMLElement>(selector)];

// Wednesday 25 November 2026 at 15:40 in Helsinki. Only the clock is held, so the card's own timers run.
beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-11-25T13:40:00Z") });
});

afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
});

describe("the card", () => {
    it("shows the month's bill with tax in the prices by default", async () => {
        const element = await card();
        expect(text(element, ".name")).toBe("Example home");
        expect(text(element, ".total")).toBe("€115.46");
        expect(text(element, ".consumption")).toBe("500.0 kWh · average 19.83 c/kWh");
        expect(text(element, ".price")).toBe("Price now 17.00 c/kWh");
        expect(all(element, ".periods button").map((button) => button.textContent?.trim())).toEqual(["Day", "Month"]);
        expect(rows(element, ".element")).toEqual(["Energy €77.81", "Transfer €37.65"]);
        expect(all(element, ".item")).toHaveLength(5);
        expect(rows(element, ".sum")).toEqual(["Total €115.46", "of which tax €23.46"]);
    });

    it("shows tax on a row of its own, or leaves it out", async () => {
        const separate = await card({ tax: "separate" });
        expect(rows(separate, ".sum")).toEqual(["Before tax €92.00", "Tax 25.5 % €23.46", "Total €115.46"]);
        const none = await card({ tax: "none" });
        expect(text(none, ".total")).toBe("€92.00");
        expect(rows(none, ".sum")).toEqual(["Total before tax €92.00"]);
    });

    it("leaves a hidden element out of everything, and lists only the picked lines when asked", async () => {
        const element = await card({ hidden_elements: ["transfer"], picked_items: ["spot"], lines: "picked", tax: "none" });
        expect(text(element, ".total")).toBe("€62.00");
        expect(all(element, ".element")).toHaveLength(1);
        expect(rows(element, ".item")).toEqual(["Spot price €59.00"]);
        expect(all(element, ".item .dot")).toHaveLength(1);
    });

    it("changes the period from the switch, and a fee is left out of a day", async () => {
        const asked: Asked[] = [];
        const element = await card({ tax: "none", show_chart: false, show_estimate: false }, hass(asked));
        all(element, ".periods button")[0].click();
        await settled(element);
        expect(text(element, ".total")).toBe("€3.00");
        expect(text(element, ".label")).toContain("Today");
        expect(rows(element, ".item")).toEqual(["Spot price €2.00", "Margin €0.00", "Transfer €1.00"]);
        expect(asked.filter((message) => message.type === "utility_cost_tracker/site")).toHaveLength(2);
    });

    it("goes to earlier periods and back, and no further than now", async () => {
        const element = await card({ show_chart: false, show_estimate: false });
        const [earlier, later] = all(element, ".earlier button") as HTMLButtonElement[];
        expect(later.disabled).toBe(true);
        earlier.click();
        await settled(element);
        // The stand-in recorder has no rows, so an earlier month is empty.
        expect(text(element, ".total")).toBe("€0.00");
        expect((all(element, ".earlier button")[1] as HTMLButtonElement).disabled).toBe(false);
    });

    it("is one row without the period switch and the earlier periods, with a share bar and a legend", async () => {
        const element = await card({
            show_periods: false,
            show_earlier: false,
            show_bill: false,
            show_chart: false,
            show_estimate: false,
            show_share: true,
            picked_items: ["spot"],
        });
        expect(all(element, ".header, .periods, .earlier, .bill")).toEqual([]);
        expect(text(element, ".value")).toContain("€115.46");
        expect(all(element, ".value > span")[0].title).toBe("incl. fixed fees €16.32");
        expect(all(element, ".value small > span").map((part) => part.textContent)).toEqual(["avg. 19.83 c/kWh", "now 17.00 c/kWh"]);
        expect(all(element, ".guess")).toEqual([]);
        expect(all(element, ".share i")).toHaveLength(3);
        expect(all(element, ".legend > span").map((entry) => entry.textContent?.replace(/\s+/g, " ").trim())).toEqual([
            "Energy €77.81",
            "Spot price €74.05",
            "Transfer €37.65",
        ]);
    });

    it("draws a bar for each part of the period, and tells by the total what fixed fees it holds", async () => {
        const element = await card({ show_estimate: false });
        expect(all(element, ".column").length).toBeGreaterThanOrEqual(28);
        expect(all(element, ".column.current")).toHaveLength(1);
        expect(text(element, ".fees")).toBe("incl. fixed fees €16.32");
    });

    it("says nothing of fixed fees for a period whose total holds none", async () => {
        const element = await card({ show_estimate: false, period: "day" });
        expect(all(element, ".column").length).toBeGreaterThan(0);
        expect(all(element, ".fees")).toEqual([]);
    });

    it("lists removed items under a heading of their own, on a site with one element too", async () => {
        const removed = [{ id: "old", name: "Old fee", cost_statistic: "old_cost", tax_statistic: "old_tax" }];
        const single = () => {
            const whole = site();
            return {
                ...whole,
                elements: whole.elements.slice(0, 1),
                items: whole.items.filter((item) => item.element === "energy"),
                removed,
            };
        };
        const answers = {
            ...hass(),
            callWS: async <T>(message: Record<string, unknown>) =>
                (message.type === "utility_cost_tracker/site"
                    ? single()
                    : message.period === "month"
                      ? {}
                      : {
                            old_cost: [
                                {
                                    start: Date.parse(message.start_time as string),
                                    end: Date.parse(message.start_time as string) + 1,
                                    change: 5,
                                },
                            ],
                        }) as T,
        };
        const element = await card({ show_estimate: false, show_chart: false, tax: "none", period: "month", lines: "picked" }, answers);
        // The month before, which is read from the statistics.
        all(element, ".earlier button")[0].click();
        await settled(element);
        expect(rows(element, ".element")).toEqual(["Energy €0.00", "Removed items €5.00"]);
        expect(text(element, ".total")).toBe("€5.00");
    });

    it("tells each share under the pointer on the share bar, and has no legend when that is switched off", async () => {
        const element = await card({ show_estimate: false, show_chart: false, show_bill: false, show_share: true, tax: "none" });
        expect(all(element, ".legend")).toHaveLength(1);
        const bar = all(element, ".share")[0];
        bar.getBoundingClientRect = () => ({ left: 0, width: 300 }) as DOMRect;
        bar.dispatchEvent(new MouseEvent("pointermove", { clientX: 200 }));
        await settled(element);
        expect(all(element, ".share .tip")[0].getAttribute("style")).toBe("right: 0");
        expect(rows(element, ".share .tip > span")).toEqual(["Energy €62.00 · 67 %", "Transfer €30.00 · 33 %", "Total €92.00"]);
        bar.dispatchEvent(new MouseEvent("pointerleave"));
        await settled(element);
        expect(all(element, ".share .tip")).toHaveLength(0);

        const bare = await card({ show_estimate: false, show_chart: false, show_bill: false, show_share: true, show_legend: false });
        expect(all(bare, ".legend")).toHaveLength(0);
        expect(bare.getGridOptions().min_rows).toBeLessThan(element.getGridOptions().min_rows as number);
    });

    it("has the estimate beside the one-row head's total, with its own average, and a brief name for a month", async () => {
        const element = await card({ show_periods: false, show_earlier: false, show_bill: false, show_chart: false }, monthBefore());
        expect(text(element, ".guess")).toMatch(/^estimate €\d+ avg\. [\d.]+ c\/kWh$/);
        expect(text(element, ".period .long")).toMatch(/^[A-Z][a-z]+ \d{4}$/);
        expect(text(element, ".period .brief")).toMatch(/^\d{1,2}\/\d{4}$/);
    });

    it("has the estimate as a line under the total when held too low for its box, and counts its least height with the line", async () => {
        const answers = monthBefore();
        const held = async (rows: number) => {
            const element = document.createElement("utility-cost-card") as UtilityCostCard;
            element.setConfig({ type: "custom:utility-cost-card", site: "home", show_bill: false, grid_options: { rows } } as never);
            element.layout = "grid";
            element.hass = answers;
            document.body.append(element);
            await settled(element);
            return element;
        };
        const low = await held(6);
        expect(low.getGridOptions().min_rows).toBe(6);
        expect(all(low, ".estimate")).toHaveLength(0);
        expect(text(low, ".estimate-line")).toMatch(/^Estimate for the whole period €/);
        const high = await held(8);
        expect(all(high, ".estimate")).toHaveLength(1);
        expect(all(high, ".estimate-line")).toHaveLength(0);
        // A card whose height follows its content has the box, where a month's rest is named by the days it is counted from.
        const boxed = await card({ show_bill: false }, answers);
        expect(all(boxed, ".estimate")).toHaveLength(1);
        expect(text(boxed, ".estimate")).toContain("The rest by the last 14 days");
    });

    it("says when the estimate comes, in its box and as the line, while the history is too short for it", async () => {
        const answers = monthBefore();
        // Five days of history: the 14 whole days from midnight on 21 November end at midnight on 5 December.
        const recent = { ...site(), since: "2026-11-20T10:00:00Z" };
        const young: HomeAssistant = {
            ...answers,
            callWS: async <T>(message: Record<string, unknown>) =>
                (message.type === "utility_cost_tracker/site" ? recent : await answers.callWS!(message)) as T,
        };
        expect(text(await card({ show_bill: false }, young), ".estimate")).toBe("The estimate shows from 12/5");
        const finnish = { ...young, locale: { language: "fi" } };
        expect(text(await card({ show_bill: false }, finnish), ".estimate")).toBe("Arvio näkyy 5.12. alkaen");
        // A history from 10:00 today gives the day's at 10:00 tomorrow, which is told by the day after.
        const today = { ...recent, since: "2026-11-25T08:00:00Z" };
        const fresh: HomeAssistant = {
            ...finnish,
            callWS: async <T>(message: Record<string, unknown>) =>
                (message.type === "utility_cost_tracker/site" ? today : await answers.callWS!(message)) as T,
        };
        expect(text(await card({ show_bill: false, period: "day" }, fresh), ".estimate")).toBe("Arvio näkyy 27.11. alkaen");
        const element = document.createElement("utility-cost-card") as UtilityCostCard;
        element.setConfig({ type: "custom:utility-cost-card", site: "home", show_bill: false, grid_options: { rows: 6 } } as never);
        element.layout = "grid";
        element.hass = young;
        document.body.append(element);
        await settled(element);
        expect(text(element, ".estimate-line")).toBe("The estimate shows from 12/5");
    });

    it("has the estimate without the previous period's rows when the history has the last days but not that period whole", async () => {
        const answers = monthBefore();
        const recent = { ...site(), since: new Date(Date.now() - 20 * 86_400_000).toISOString() };
        const young: HomeAssistant = {
            ...answers,
            callWS: async <T>(message: Record<string, unknown>) =>
                (message.type === "utility_cost_tracker/site" ? recent : await answers.callWS!(message)) as T,
        };
        const box = text(await card({ show_bill: false }, young), ".estimate");
        expect(box).toContain("The rest by the last 14 days");
        expect(box).not.toContain("The previous");
        expect(text(await card({ show_bill: false }, answers), ".estimate")).toContain("The previous whole period");
    });

    it("says a price once when the average paid and the price now read the same, and leaves a lone price now its unit", async () => {
        // 59 and 20 with tax over 500 kWh is 19.83 c/kWh, which a site with one constant price also pays now.
        const flat = hass([], () => ({ ...site(), prices: { ...site().prices, total: 19.829 } }));
        const row = { show_periods: false, show_earlier: false, show_bill: false, show_chart: false, show_estimate: false };
        const parts = (element: UtilityCostCard) => all(element, ".value small > span").map((part) => part.textContent?.trim());
        expect(parts(await card(row, flat))).toEqual(["19.83 c/kWh"]);
        expect(text(await card({ show_estimate: false, show_chart: false }, flat), ".consumption")).toBe("500.0 kWh");
        expect(text(await card({ show_estimate: false, show_chart: false }, flat), ".price")).toBe("Price now 19.83 c/kWh");
        // A price that varies keeps both, and the average stays in the full head too.
        expect(parts(await card(row))).toEqual(["avg. 19.83 c/kWh", "now 17.00 c/kWh"]);
        expect(text(await card({ show_estimate: false, show_chart: false }), ".consumption")).toContain("average 19.83 c/kWh");
        const alone = await card({ ...row, show_consumption: false });
        expect(parts(alone)).toEqual(["now 17.00 c/kWh"]);
        expect(all(alone, ".now.alone")).toHaveLength(1);
    });

    it("gives a scale's numbers the decimals its step needs, however small the amounts", async () => {
        // Half a thousandth of a kWh in the month's first day, on a site whose bars are all empty.
        const answers = consumed(0.024);
        const element = await card({ show_estimate: false }, answers);
        expect(rows(element, ".numbers.rate")).toEqual(["0.0010 kW 0.0005"]);
    });

    it("has the line's scale per hour, with an energy's hours cancelled out into a power", async () => {
        const scale = async (unit: string) => rows(await card({ show_estimate: false }, consumed(4.8, unit)), ".numbers.rate")[0];
        expect(await scale("MWh")).toMatch(/^[\d.]+ MW /);
        expect(await scale("m³")).toMatch(/^[\d.]+ m³\/h /);
    });

    it("has the legend over the chart, and under the share bar without one", async () => {
        const over = await card({ show_bill: false, show_share: true });
        expect(all(over, ".chart .legend.inside")).toHaveLength(1);
        expect(all(over, ".legend")).toHaveLength(1);
        const under = await card({ show_bill: false, show_share: true, show_chart: false });
        expect(all(under, ".list.legend")).toHaveLength(1);
        expect(all(under, ".legend.inside")).toHaveLength(0);
    });

    it("leaves room for the legend over the line, on both scales", async () => {
        const mocks = [
            vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(18),
            vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(120),
            vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(300),
        ];
        try {
            const element = await card({ show_estimate: false, show_bill: false }, consumed(4.8));
            // At the chart's top without the legend, and a fifth lower with it.
            await vi.waitFor(() =>
                expect(element.shadowRoot!.querySelector(".usage-line polyline")!.getAttribute("points")).toBe("0.500,20.00"),
            );
        } finally {
            mocks.forEach((mock) => mock.mockRestore());
        }
    });

    it("leaves out a number under the legend on its side alone, and says the unit on the next", async () => {
        const mocks = [
            vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(18),
            vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(120),
            vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(300),
            // The numbers' width, to which their gaps add 6 px.
            vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(50),
        ];
        // Where the legend starts.
        const left = vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockReturnValue(57);
        const scales = async () => {
            const config = { show_estimate: false, show_bill: false, cost_soft_max: 0.5, consumption_soft_max: 1 };
            const element = await card(config, consumed(4.8));
            await vi.waitFor(() => expect(rows(element, ".numbers.rate")).toEqual(["1.0 kW 0.5"]));
            // The unseen copy has them all whatever is left out, or the measuring would go back and forth.
            expect(all(element, ".numbers.cost [data-room]")[0].dataset.room).toBe("15 €\n10 €\n5 €");
            return rows(element, ".numbers.cost");
        };
        try {
            expect(await scales()).toEqual(["15 € 10 5"]);
            left.mockReturnValue(55);
            expect(await scales()).toEqual(["10 € 5"]);
        } finally {
            [...mocks, left].forEach((mock) => mock.mockRestore());
        }
    });

    it("has each axis label centred under the bar it names", async () => {
        const element = await card({ show_estimate: false });
        // November has 30 bars, labelled under the 1st, 8th, 16th, 23rd and 30th, with the ends kept within the chart.
        const month = all(element, ".axis span").map((label) => [label.textContent?.trim(), label.getAttribute("style")]);
        const at = (share: string, label: string) => {
            const half = `${(label.length * 0.55).toFixed(2)}ch`;
            return `left: clamp(${half}, (100% + 2px) * ${share} - 1px, 100% - ${half})`;
        };
        expect(month).toEqual([
            ["1", at("0.0167", "1")],
            ["8", at("0.2500", "8")],
            ["16", at("0.5167", "16")],
            ["23", at("0.7500", "23")],
            ["30", at("0.9833", "30")],
        ]);
        all(element, ".periods button")[0].click();
        await settled(element);
        const day = all(element, ".axis span").map((label) => [label.textContent?.trim(), label.getAttribute("style")]);
        expect(day).toEqual([
            ["0", at("0.0208", "0")],
            ["6", at("0.2708", "6")],
            ["12", at("0.5208", "12")],
            ["18", at("0.7708", "18")],
            ["23", at("0.9792", "23")],
        ]);
    });

    it("tells what a bar holds under the pointer, and opens the bar's own period when it is pressed", async () => {
        const element = await card({ show_estimate: false });
        const plot = all(element, ".bars")[0];
        plot.getBoundingClientRect = () => ({ left: 0, width: 300 }) as DOMRect;
        plot.dispatchEvent(new MouseEvent("pointermove", { clientX: 1 }));
        await settled(element);
        expect(text(element, ".tip b")).toBe("Sun, 11/1");
        expect(rows(element, ".tip > span")[0]).toBe("Total €0.00");
        plot.dispatchEvent(new MouseEvent("pointerleave"));
        await settled(element);
        expect(all(element, ".tip")).toHaveLength(0);

        all(element, "button.column")[0].click();
        await settled(element);
        expect(all(element, ".periods .on")[0].textContent).toContain("Day");
        expect(all(element, ".column")).toHaveLength(24);
        // A day's hours open nothing, as the site doesn't follow hours.
        expect(all(element, "button.column")).toHaveLength(0);
    });

    it("without the period switch stays on its period: the one-row head's period is plain text and the bars open nothing", async () => {
        const element = await card({ show_periods: false, show_earlier: false, show_estimate: false });
        expect(all(element, ".compact .period")).toHaveLength(1);
        expect(all(element, ".compact button")).toHaveLength(0);
        expect(all(element, ".column").length).toBeGreaterThan(0);
        expect(all(element, "button.column")).toHaveLength(0);

        const arrows = await card({ show_periods: false, show_estimate: false });
        expect(all(arrows, "button.column")).toHaveLength(0);
    });

    it("draws the consumption as a line over the bars, up to the part under way, unless switched off", async () => {
        // 4.8 kWh in the month's first day, which is 0.2 an hour, and nothing written since.
        const used = consumed(4.8);
        const element = await card({ show_estimate: false }, used);
        const points = element.shadowRoot!.querySelector(".usage-line polyline")!.getAttribute("points")!.split(" ");
        expect(points).toEqual(["0.500,0.00"]);
        // The scale has two steps when nothing has cost anything, and the line's follows it.
        expect(rows(element, ".numbers.rate")).toEqual(["0.2 kW 0.1"]);
        expect(text(element, ".numbers.cost")).toBe("");
        expect(all(await card({ show_estimate: false, show_usage: false }), ".usage-line")).toHaveLength(0);
    });

    it("takes a soft max as the least its scales reach, the cost's per hour times a bar's hours", async () => {
        // 0.2 kW in the month's first day, and nothing has cost anything.
        const used = consumed(4.8);
        const scales = async (config: Record<string, unknown>) => {
            const element = await card({ show_estimate: false, ...config }, used);
            return [...rows(element, ".numbers.cost"), ...rows(element, ".numbers.rate")];
        };
        // Under what was used, it changes nothing.
        expect(await scales({ consumption_soft_max: 0.1 })).toEqual(["", "0.2 kW 0.1"]);
        expect(await scales({ consumption_soft_max: 1 })).toEqual(["", "1.0 kW 0.5"]);
        // A month's bars are days, so 0.5 an hour is 12 a bar, in three steps of 5, which the line's scale shares.
        expect(await scales({ cost_soft_max: 0.5, consumption_soft_max: 1 })).toEqual(["15 € 10 5", "1.5 kW 1.0 0.5"]);
        // A day's bars are hours, so 0.5 a bar. A year's are months, so 365 a bar, in two steps of 200.
        expect((await scales({ cost_soft_max: 0.5, period: "day" }))[0]).toBe("0.6 € 0.4 0.2");
        const yearly: HomeAssistant = {
            ...used,
            callWS: async <T>(message: Record<string, unknown>) => {
                const answer = await used.callWS!<Record<string, unknown>>(message);
                return (
                    message.type === "utility_cost_tracker/site"
                        ? { ...answer, periods: { ...(answer.periods as object), year: { start: "", consumption: 0, items: {} } } }
                        : answer
                ) as T;
            },
        };
        const year = await card({ show_estimate: false, cost_soft_max: 0.5, period: "year" }, yearly);
        expect(rows(year, ".numbers.cost")).toEqual(["400 € 200"]);
    });

    it("keeps a bar's amount in the decimals of what it cost, whatever the soft max", async () => {
        // A cent before tax in the month's first day.
        const cheap: HomeAssistant = {
            ...hass(),
            callWS: async <T>(message: Record<string, unknown>) =>
                (message.type === "utility_cost_tracker/site"
                    ? site()
                    : {
                          "utility_cost_tracker:home_spot_cost": [
                              {
                                  start: Date.parse(message.start_time as string),
                                  end: Date.parse(message.start_time as string) + 1,
                                  change: 0.01,
                              },
                          ],
                      }) as T,
        };
        const label = async (config: Record<string, unknown>) =>
            all(await card({ show_estimate: false, ...config }, cheap), ".column")[0].getAttribute("aria-label");
        expect(await label({})).toMatch(/ €0\.010$/);
        expect(await label({ cost_soft_max: 10 })).toMatch(/ €0\.010$/);
    });

    it("asks for a site when it has none, and says when the site is gone", async () => {
        const asked: Asked[] = [];
        const empty = await card({ site: undefined }, hass(asked));
        expect(text(empty, ".message")).toBe("Choose a site in the card's settings");
        expect(asked).toEqual([]);
        const gone = await card(
            {},
            hass([], () => {
                throw { code: "not_found" };
            }),
        );
        expect(text(gone, ".message")).toBe("The site wasn't found. It may have been removed, or it isn't loaded.");
    });

    it("refuses settings it can't use", () => {
        const element = document.createElement("utility-cost-card") as UtilityCostCard;
        for (const config of [
            { period: "decade" },
            { tax: "some" },
            { lines: "few" },
            { row_step: "third" },
            { height: -1 },
            { cost_soft_max: 0 },
            { cost_soft_max: Infinity },
            { consumption_soft_max: "1" },
        ]) {
            expect(() => element.setConfig({ type: "custom:utility-cost-card", ...config } as never)).toThrow();
        }
    });

    it("takes a whole section, and its least height follows its parts", async () => {
        const whole = (await card()).getGridOptions();
        const small = (
            await card({ show_periods: false, show_earlier: false, show_bill: false, show_chart: false, show_estimate: false })
        ).getGridOptions();
        expect(whole).toMatchObject({ columns: 12, min_columns: 12, rows: "auto" });
        expect(whole.min_rows as number).toBeGreaterThan(small.min_rows as number);
    });

    it("fits in half a section only with the one-row head and neither a chart nor a bill", async () => {
        const head = { show_periods: false, show_earlier: false };
        const narrow = { ...head, show_chart: false, show_bill: false };
        expect((await card(narrow)).getGridOptions().min_columns).toBe(6);
        expect((await card({ ...narrow, show_chart: true })).getGridOptions().min_columns).toBe(12);
        expect((await card({ ...narrow, show_bill: true })).getGridOptions().min_columns).toBe(12);
        expect((await card({ ...narrow, show_earlier: true })).getGridOptions().min_columns).toBe(12);
    });

    it("counts the head's two lines into its least height on fewer columns than a whole section", async () => {
        // A fixed height lower than the card needs is raised to its least, which is 20 px more with the head on two lines.
        const narrow = { show_periods: false, show_earlier: false, show_chart: false, show_bill: false, height_mode: "fixed", height: 1 };
        const least = (element: UtilityCostCard) =>
            Number.parseFloat(element.shadowRoot!.querySelector<HTMLElement>("ha-card")!.style.height);
        const whole = least(await card(narrow));
        expect(least(await card({ ...narrow, grid_options: { columns: 6 } }))).toBe(whole + 20);
        expect(least(await card({ ...narrow, layout_options: { grid_columns: 2 } }))).toBe(whole + 20);
        expect(least(await card({ ...narrow, grid_options: { columns: "full" } }))).toBe(whole);
    });
});

/**
 * The site selling what its panels make: sold energy as untaxed income of 12 in the month and 1 today, read from a
 * meter of its own, with a selling price of 4 now. On a site that produces, its own meter is what it sells.
 */
function selling(utility = "electricity") {
    const whole = site();
    whole.utility = utility;
    whole.elements.push({ id: "sold", name: "Sold energy", tax: 0, income: true } as never);
    whole.items.push({
        ...whole.items[0],
        id: "sold",
        element: "sold",
        name: "Sold",
        cost_statistic: "sold_cost",
        tax_statistic: "sold_tax",
    });
    whole.periods.month.items = { ...whole.periods.month.items, sold: { amount: 12, tax: 0 } } as never;
    whole.periods.day.items = { ...whole.periods.day.items, sold: { amount: 1, tax: 0 } } as never;
    whole.prices = { ...whole.prices, sold: 4 };
    return whole;
}

describe("income", () => {
    it("is subtracted from the total, told beside the costs, and listed last with a minus", async () => {
        const element = await card(
            {},
            hass([], () => selling()),
        );
        expect(text(element, ".total")).toBe("€103.46");
        expect(text(element, ".sides")).toBe("costs €115.46 · income €12.00");
        expect(rows(element, ".element")).toEqual(["Energy €77.81", "Transfer €37.65", "Sold energy -€12.00"]);
        expect(text(element, ".price")).toBe("Price now 17.00 c/kWh");
        // Left out of the average paid, which stays the costs' own.
        expect(text(element, ".consumption")).toBe("500.0 kWh · average 19.83 c/kWh");
    });

    it("counts up first when income is the positive side, and the costs are subtracted", async () => {
        const element = await card(
            { positive: "income" },
            hass([], () => selling()),
        );
        expect(text(element, ".total")).toBe("-€103.46");
        expect(text(element, ".sides")).toBe("income €12.00 · costs €115.46");
        expect(rows(element, ".element")[0]).toBe("Sold energy €12.00");
    });

    it("counts up by default on a site that produces, with the selling price and what was sold", async () => {
        const element = await card(
            {},
            hass([], () => selling("electricity_production")),
        );
        expect(rows(element, ".element")[0]).toBe("Sold energy €12.00");
        expect(text(element, ".price")).toBe("Selling price now 4.00 c/kWh");
        expect(text(element, ".consumption")).toBe("sold 500.0 kWh · average 2.40 c/kWh");
    });

    it("has a second share bar under the first, and the bars stacked both ways from zero with a mark at their net", async () => {
        // The first day of whatever is asked cost 5 in spot price and brought 3 in sold energy.
        const rows = (start: number) => ({ start, end: start + 24 * 3_600_000, change: 0, sum: 0 });
        const both: HomeAssistant = {
            ...hass(),
            callWS: async <T>(message: Record<string, unknown>) => {
                if (message.type === "utility_cost_tracker/site") {
                    return selling() as T;
                }
                const start = Date.parse(message.start_time as string);
                return {
                    "utility_cost_tracker:home_spot_cost": [{ ...rows(start), change: 5 }],
                    sold_cost: [{ ...rows(start), change: 3 }],
                } as T;
            },
        };
        const element = await card({ show_share: true }, both);
        expect(all(element, ".share-bar")).toHaveLength(2);
        expect(all(element, ".grid.zero")).toHaveLength(1);
        expect(all(element, ".stack.down i")).toHaveLength(1);
        expect(all(element, ".net")).toHaveLength(1);
    });

    it("has no line of sides or second share bar on a site without income", async () => {
        const element = await card({ show_share: true });
        expect(text(element, ".sides")).toBeUndefined();
        expect(all(element, ".share-bar")).toHaveLength(1);
    });
});

describe("the editor", () => {
    async function editor(config: Record<string, unknown>) {
        const element = document.createElement("utility-cost-card-editor");
        element.setConfig({ type: "custom:utility-cost-card", site: "home", ...config } as never);
        element.hass = hass();
        document.body.append(element);
        for (let turn = 0; turn < 5; turn++) {
            await new Promise((resolve) => setTimeout(resolve));
            await element.updateComplete;
        }
        const form = element.shadowRoot!.querySelector("ha-form") as HTMLElement & { schema: { name: string; schema?: unknown[] }[] };
        const changed = (value: Record<string, unknown>) => {
            let config: Record<string, unknown> | undefined;
            element.addEventListener("config-changed", (event) => (config = (event as CustomEvent).detail.config), { once: true });
            form.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { type: "custom:utility-cost-card", ...value } } }));
            return config;
        };
        return { form, changed };
    }

    it("offers a colour for each of the site's elements by name, and keeps only the ones picked", async () => {
        const { form, changed } = await editor({});
        const colors = form.schema.find((entry) => entry.name === "colors");
        expect(colors?.schema).toEqual([
            { name: "energy", label: "Energy", selector: { ui_color: { default_color: "primary" } } },
            { name: "transfer", label: "Transfer", selector: { ui_color: { default_color: "purple" } } },
        ]);
        expect(changed({ site: "home", colors: { energy: "teal", transfer: "default" } })?.colors).toEqual({ energy: "teal" });
        expect(changed({ site: "home", colors: { energy: "", transfer: undefined } })).not.toHaveProperty("colors");
        // Another site's elements have other ids.
        expect(changed({ site: "cabin", colors: { energy: "teal" } })).not.toHaveProperty("colors");
    });
});
