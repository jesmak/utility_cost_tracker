import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { HomeAssistant } from "../src/hass";
import { costHeight } from "../src/size";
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
        expect(text(element, ".look-title")).toBe("Example home");
        expect(text(element, ".total")).toBe("€115.46");
        expect(text(element, ".facts")).toBe("500.0 kWh · avg. 19.83 c/kWh · incl. fixed fees €16.32");
        expect(text(element, ".now")).toBe("now 17.00 c/kWh");
        expect(all(element, ".look-segment").map((button) => button.textContent?.trim())).toEqual(["Day", "Month"]);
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
        all(element, ".look-segment")[0].click();
        await settled(element);
        expect(text(element, ".total")).toBe("€3.00");
        expect(text(element, ".period")).toContain("Today");
        expect(rows(element, ".item")).toEqual(["Spot price €2.00", "Margin €0.00", "Transfer €1.00"]);
        expect(asked.filter((message) => message.type === "utility_cost_tracker/site")).toHaveLength(2);
    });

    it("goes to earlier periods and back, and no further than now", async () => {
        const element = await card({ show_chart: false, show_estimate: false });
        const [earlier, later] = all(element, ".arrow") as HTMLButtonElement[];
        expect(later.disabled).toBe(true);
        earlier.click();
        await settled(element);
        // The stand-in recorder has no rows, so an earlier month is empty.
        expect(text(element, ".total")).toBe("€0.00");
        expect((all(element, ".arrow")[1] as HTMLButtonElement).disabled).toBe(false);
    });

    it("draws a bar for each part of the period, and tells by the total what fixed fees it holds", async () => {
        const element = await card({ show_estimate: false });
        expect(all(element, ".column").length).toBeGreaterThanOrEqual(28);
        expect(all(element, ".column.current")).toHaveLength(1);
        expect(text(element, ".fees")).toBe("· incl. fixed fees €16.32");
        // A narrow card hides them, so the total's tooltip has them too.
        expect(all(element, ".total")[0].title).toBe("incl. fixed fees €16.32");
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
        all(element, ".arrow")[0].click();
        await settled(element);
        expect(rows(element, ".element")).toEqual(["Energy €0.00", "Removed items €5.00"]);
        expect(text(element, ".total")).toBe("€5.00");
    });

    it("tells each share under the pointer on the share bar, and is lower with the legend switched off", async () => {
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

    it("has the same box for the estimate whatever there is to compare with", async () => {
        const young = (since: string): HomeAssistant => {
            const answers = monthBefore();
            return {
                ...answers,
                callWS: async <T>(message: Record<string, unknown>) =>
                    (message.type === "utility_cost_tracker/site" ? { ...site(), since } : await answers.callWS!(message)) as T,
            };
        };
        const box = async (config: Record<string, unknown>, from: HomeAssistant) => {
            const element = await card({ show_bill: false, ...config }, from);
            expect(all(element, ".estimate .row")).toHaveLength(3);
            expect(all(element, ".estimate .progress")).toHaveLength(1);
            return { element, rows: rows(element, ".estimate .row") };
        };
        const whole = await box({}, monthBefore());
        expect(whole.rows[0]).toMatch(/^Estimate for the whole month €[\d.]+$/);
        expect(whole.rows[1]).toMatch(/^Last month by this time €[\d.]+ ▲/);
        expect(whole.rows[2]).toMatch(/^The whole last month €30\.00$/);
        // What it is counted from, and how far the total is on the way there.
        expect(all(whole.element, ".estimate .row")[0].title).toContain("The rest by the last 14 days");
        expect(all(whole.element, ".progress")[0].title).toMatch(/^\d+ % of the estimate used, 82 % of the period passed$/);

        // Twenty days of history have the last 14, but not the month before.
        const some = await box({}, young(new Date(Date.now() - 20 * 86_400_000).toISOString()));
        expect(some.rows.slice(1)).toEqual(["Last month by this time –", "The whole last month –"]);
        // Five days: the 14 whole days from midnight on 21 November end at midnight on 5 December.
        expect((await box({}, young("2026-11-20T10:00:00Z"))).rows[0]).toBe("The estimate shows from 12/5 –");
        const finnish = { ...young("2026-11-20T10:00:00Z"), locale: { language: "fi" } };
        expect((await box({}, finnish)).rows[0]).toBe("Arvio näkyy 5.12. alkaen –");
        // A history from 10:00 today gives the day's at 10:00 tomorrow, which is told by the day after.
        expect((await box({ period: "day" }, young("2026-11-25T08:00:00Z"))).rows[0]).toBe("The estimate shows from 11/27 –");
    });

    it("compares an earlier period with the one before it", async () => {
        // October, and 600 kWh at 120 in September, which has tax on it too, against 500 at 150.
        const months: HomeAssistant = {
            ...hass(),
            callWS: async <T>(message: Record<string, unknown>) => {
                if (message.type === "utility_cost_tracker/site") {
                    return site() as T;
                }
                const start = Date.parse(message.start_time as string);
                const september = start < Date.parse("2026-09-30T21:00:00Z");
                const row = (change: number) => [{ start, end: start + 24 * 3_600_000, change, sum: change }];
                return {
                    "utility_cost_tracker:home_spot_cost": row(september ? 120 : 150),
                    "utility_cost_tracker:home_consumption": row(september ? 600 : 500),
                } as T;
            },
        };
        const element = await card({ show_bill: false, show_chart: false }, months);
        all(element, ".arrow")[0].click();
        await settled(element);
        expect(rows(element, ".estimate .row")).toEqual([
            "The month before €120.00 ▲ 25 %",
            "Consumption then 600.0 kWh ▼ 17 %",
            "Average price then 20.00 c/kWh ▲ 50 %",
        ]);
        // Both on one bar: this one fills it, and the mark is at the one before.
        expect(all(element, ".progress i")[0].style.width).toBe("100%");
        expect(all(element, ".progress u")[0].style.left).toBe("80%");
    });

    it("tells no percentage against a month that used nothing", async () => {
        const months: HomeAssistant = {
            ...hass(),
            callWS: async <T>(message: Record<string, unknown>) => {
                if (message.type === "utility_cost_tracker/site") {
                    return { ...site(), since: "2026-08-01T00:00:00Z" } as T;
                }
                const start = Date.parse(message.start_time as string);
                const change = start < Date.parse("2026-09-30T20:00:00Z") ? 0 : 500;
                return { "utility_cost_tracker:home_consumption": [{ start, end: start + 24 * 3_600_000, change, sum: change }] } as T;
            },
        };
        const element = await card({ show_bill: false, show_chart: false }, months);
        all(element, ".arrow")[0].click();
        await settled(element);
        expect(rows(element, ".estimate .row")[1]).toBe("Consumption then 0.00 kWh –");
        // Nothing against nothing is no change.
        expect(rows(element, ".estimate .row")[0]).toBe("The month before €0.00 ± 0 %");
    });

    it("has the utility's icon, the user's own, or none", async () => {
        const icon = async (config: Record<string, unknown>) => {
            const element = await card(
                config,
                hass([], () => ({ ...site(), utility: "electricity_production" })),
            );
            return (element.shadowRoot!.querySelector(".look-disc ha-icon") as unknown as { icon?: string } | null)?.icon;
        };
        for (const layout of ["full", "compact", "line"]) {
            expect(await icon({ layout })).toBe("mdi:solar-power");
            expect(await icon({ layout, icon: "mdi:home" })).toBe("mdi:home");
            expect(await icon({ layout, icon_mode: "auto", icon: "mdi:home" })).toBe("mdi:solar-power");
            expect(await icon({ layout, icon_mode: "custom" })).toBeUndefined();
        }
    });

    it("leaves out a day the history began in the middle of only when told to, and not while it is all there is", async () => {
        const from = (since: string): HomeAssistant => {
            const start = Date.parse(since);
            return {
                ...hass(),
                callWS: async <T>(message: Record<string, unknown>) => {
                    if (message.type === "utility_cost_tracker/site") {
                        return { ...site(), since } as T;
                    }
                    const midnight = Date.parse("2026-11-19T22:00:00Z");
                    const day = (number: number, change: number) => ({
                        start: midnight + number * 86_400_000,
                        end: midnight + (number + 1) * 86_400_000,
                        change,
                        sum: change,
                    });
                    const asked = Date.parse(message.start_time as string);
                    const rows = [day(0, 6), day(1, 48)].filter((row) => row.end > start && row.start >= asked);
                    return { "utility_cost_tracker:home_spot_cost": rows, "utility_cost_tracker:home_consumption": rows } as T;
                },
            };
        };
        // From 21.00 on the 20th, so 6 kWh in three hours is the same 2 kW as 48 in the next day.
        const began = "2026-11-20T19:00:00Z";
        const drawn = async (config: Record<string, unknown>, since = began) => {
            const element = await card({ show_estimate: false, show_bill: false, show_legend: false, ...config }, from(since));
            const points = element.shadowRoot!.querySelector(".usage-line polyline")?.getAttribute("points")?.split(" ") ?? [];
            return { bars: all(element, ".column").flatMap((column, index) => (column.querySelector("i") ? [index + 1] : [])), points };
        };
        const whole = await drawn({});
        expect(whole.bars).toEqual([20, 21]);
        const [first, second] = whole.points.map((point) => point.split(",")[1]);
        expect(first).toBe(second);
        const cut = await drawn({ show_partial: false });
        expect(cut.bars).toEqual([21]);
        expect(cut.points[0]).toMatch(/^20\.5/);
        // November is all the year has, and still under way.
        const only = { ...site(), periods: { ...site().periods, year: { start: "", consumption: 54, items: {} } } };
        const yearly = { ...from(began) };
        const days = yearly.callWS!;
        yearly.callWS = async <T>(message: Record<string, unknown>) =>
            (message.type === "utility_cost_tracker/site" ? { ...only, since: began } : await days(message)) as T;
        const year = await card({ period: "year", show_partial: false, show_bill: false }, yearly);
        expect(all(year, ".column.current i").length).toBeGreaterThan(0);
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
        expect(all(over, ".chart .look-legend")).toHaveLength(1);
        expect(all(over, ".legend")).toHaveLength(0);
        const under = await card({ show_bill: false, show_share: true, show_chart: false });
        expect(all(under, ".list .legend > span")).toHaveLength(2);
        expect(all(under, ".look-legend")).toHaveLength(0);
    });

    it("leaves the chart the rest of the room when a bill over its most fits after all", async () => {
        const content = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get");
        const list = async (height: number) => {
            content.mockReturnValue(height);
            const element = await card({ list_rows: 1 });
            return all(element, ".bill")[0].style.height;
        };
        try {
            const scrolling = parseFloat(await list(1000));
            expect(scrolling).toBeGreaterThan(65);
            expect(await list(65)).toBe("");
        } finally {
            content.mockRestore();
        }
    });

    it("tightens the bill's lines when that is enough for it not to scroll", async () => {
        const content = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get");
        // The bill's spacing, by how many pixels it is over the room it gets.
        const tight = async (over: number) => {
            content.mockReturnValue(0);
            const element = await card({ list_rows: 1, show_chart: false });
            const lines = all(element, ".bill .lines")[0];
            const count = lines.querySelectorAll(".element, .item, .sum").length;
            content.mockReturnValue(1000);
            element.requestUpdate();
            await settled(element);
            const room = parseFloat(all(element, ".bill")[0].style.height) % 64;
            // A whole number of rows more leaves over as much, so the room is the same part of a row.
            content.mockReturnValue(64 + room + over);
            element.requestUpdate();
            await settled(element);
            return [count, parseFloat(lines.style.getPropertyValue("--tight") || "0")];
        };
        try {
            expect((await tight(0))[1]).toBe(0);
            const [count, given] = await tight(5);
            expect(given * count).toBeGreaterThanOrEqual(5);
            expect(given * count).toBeLessThan(6);
            // More than 3 px a line scrolls, at the whole spacing.
            expect((await tight(3 * count + 1))[1]).toBe(0);
        } finally {
            content.mockRestore();
        }
    });

    it("leaves room for the legend over the line, on both scales", async () => {
        const mocks = [
            vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(18),
            vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(120),
            vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(300),
            vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(300),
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
        all(element, ".look-segment")[0].click();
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

    it("isn't drawn again while the pointer moves along the same bar", async () => {
        const element = await card({ show_estimate: false });
        const plot = all(element, ".bars")[0];
        plot.getBoundingClientRect = () => ({ left: 0, width: 300 }) as DOMRect;
        plot.dispatchEvent(new MouseEvent("pointermove", { clientX: 1 }));
        await settled(element);
        const drawn = vi.spyOn(element as unknown as { render: () => unknown }, "render");
        plot.dispatchEvent(new MouseEvent("pointermove", { clientX: 2 }));
        await settled(element);
        expect(drawn).not.toHaveBeenCalled();
        expect(text(element, ".tip b")).toBe("Sun, 11/1");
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
        expect(all(element, ".look-segment.on")[0].textContent).toContain("Day");
        expect(all(element, ".column")).toHaveLength(24);
        // A day's hours open nothing, as the site doesn't follow hours.
        expect(all(element, "button.column")).toHaveLength(0);
    });

    it("shows a bar's popup at a finger's first press, and opens the bar at the second", async () => {
        const element = await card({ show_estimate: false });
        const press = async (index: number) => {
            const column = all(element, "button.column")[index];
            column.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch", bubbles: true, composed: true }));
            column.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "touch" }));
            column.click();
            await settled(element);
        };
        await press(0);
        expect(text(element, ".tip b")).toBe("Sun, 11/1");
        expect(text(element, ".tip em")).toBe("Press again to open");
        expect(text(element, ".look-segment.on")).toBe("Month");
        // Another bar moves the popup, and a touch elsewhere closes it.
        await press(1);
        expect(text(element, ".tip b")).toBe("Mon, 11/2");
        document.body.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch", bubbles: true, composed: true }));
        await settled(element);
        expect(all(element, ".tip")).toHaveLength(0);
        // Another card's chart is elsewhere too.
        await press(1);
        const other = await card({ show_estimate: false });
        all(other, ".column")[0].dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch", bubbles: true, composed: true }));
        await settled(element);
        expect(all(element, ".tip")).toHaveLength(0);
        await press(1);
        await press(1);
        expect(text(element, ".look-segment.on")).toBe("Day");
        expect(text(element, ".period")).toContain("Mon, 11/2/2026");
    });

    it("opens nothing from the bars without the period switch, which is the way back", async () => {
        const element = await card({ show_periods: false, show_estimate: false });
        expect(all(element, ".column").length).toBeGreaterThan(0);
        expect(all(element, "button.column")).toHaveLength(0);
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

    it("says what keeps it from showing its site, under only the header its settings give", async () => {
        const asked: Asked[] = [];
        const failing = (code: string) =>
            hass([], () => {
                throw { code };
            });
        const told = (element: UtilityCostCard) => [
            (element.shadowRoot!.querySelector(".look-message ha-icon") as HTMLElement).getAttribute("icon"),
            text(element, ".look-message"),
        ];
        const empty = await card({ site: undefined }, hass(asked));
        expect(told(empty)).toEqual(["mdi:cog-outline", "Select a site in the card's settings"]);
        expect(asked).toEqual([]);
        const gone = await card({}, failing("not_found"));
        expect(told(gone)).toEqual(["mdi:help-circle-outline", "Site not found"]);
        const waiting = await card({}, failing("not_loaded"));
        expect(told(waiting)).toEqual(["mdi:cloud-off-outline", "The site's costs are not available right now"]);
        for (const element of [empty, gone, waiting]) {
            expect(all(element, "ha-card > *")).toHaveLength(1);
        }
        const headed = await card({ title: "Electricity", icon: "mdi:home" }, failing("not_found"));
        expect(all(headed, "ha-card > *").map((part) => part.classList[0])).toEqual(["look-header", "look-message"]);
        expect(text(headed, ".look-header")).toBe("Electricity");
        expect(all(headed, ".look-disc")).toHaveLength(1);
        expect(all(headed, ".look-beside")).toHaveLength(0);
        // Two rows have no room for the icon over the text under a header.
        const low = { layout: "compact", show_chart: false };
        expect(all(await card({ ...low, title: "Electricity" }, failing("not_found")), ".look-beside")).toHaveLength(1);
        expect(all(await card(low, failing("not_found")), ".look-beside")).toHaveLength(0);
        const line = await card({ layout: "line", title: "Electricity" }, failing("not_found"));
        expect(text(line, "ha-card")).toBe("Site not found");
        expect(all(line, ".look-line .look-beside")).toHaveLength(1);
        expect(all(line, ".look-line[role]")).toHaveLength(0);
    });

    it("keeps what it has read over a failure that passes", async () => {
        let code: string | undefined;
        const element = await card(
            {},
            hass([], () => {
                if (code) throw { code };
                return site();
            }),
        );
        const again = async (next: string) => {
            code = next;
            element.remove();
            document.body.append(element);
            await settled(element);
        };
        await again("not_loaded");
        expect(all(element, ".look-message")).toHaveLength(0);
        expect(text(element, ".total")).toBe("€115.46");
        await again("not_found");
        expect(text(element, ".look-message")).toBe("Site not found");
    });

    it("refuses settings it can't use", () => {
        const element = document.createElement("utility-cost-card") as UtilityCostCard;
        for (const config of [
            { period: "decade" },
            { tax: "some" },
            { lines: "few" },
            { layout: "table" },
            { chart_rows: 5 },
            { rows: 3 },
            { height: -1 },
            { list_rows: 0 },
            { cost_soft_max: 0 },
            { cost_soft_max: Infinity },
            { consumption_soft_max: "1" },
            { icon_mode: "none" },
        ]) {
            expect(() => element.setConfig({ type: "custom:utility-cost-card", ...config } as never)).toThrow();
        }
    });

    it("names the options that are gone, each with the README's upgrade section", () => {
        const element = document.createElement("utility-cost-card") as UtilityCostCard;
        const gone = { height_mode: "fixed", max_height: 400, row_step: "half", scroll_indicator: "fade" };
        expect(() => element.setConfig({ type: "custom:utility-cost-card", ...gone } as never)).toThrow(/height_mode, .*upgrade section/);
        for (const name of Object.keys(gone)) {
            expect(() => element.setConfig({ type: "custom:utility-cost-card", ...gone } as never)).toThrow(name);
        }
    });

    it("is as high whatever the period, and before the site has been read", async () => {
        const height = (element: UtilityCostCard) => all(element, "ha-card")[0].style.height;
        const unread = document.createElement("utility-cost-card") as UtilityCostCard;
        unread.setConfig({ type: "custom:utility-cost-card", site: "home", show_bill: false } as never);
        unread.hass = { ...hass(), callWS: () => new Promise(() => undefined) };
        document.body.append(unread);
        await settled(unread);
        const element = await card({ show_bill: false });
        const month = height(element);
        expect(height(unread)).toBe(month);
        all(element, ".look-segment")[0].click();
        await settled(element);
        expect(height(element)).toBe(month);
        // On a sections view's whole rows.
        expect((Number.parseInt(month) + 8) % 64).toBe(0);
    });

    it("takes a whole section, or half of one when compact without its chart", async () => {
        const whole = (await card()).getGridOptions();
        expect(whole).toMatchObject({ columns: 12, min_columns: 12, max_columns: 12 });
        // Without rows of its own the cell fits the card.
        expect(whole).not.toHaveProperty("rows");
        const small = (await card({ layout: "compact", show_chart: false })).getGridOptions();
        expect(small.min_columns).toBe(6);
        expect(small.min_rows as number).toBeLessThan(whole.min_rows as number);
        expect((await card({ layout: "compact" })).getGridOptions().min_columns).toBe(12);
        expect((await card({ layout: "line" })).getGridOptions()).toMatchObject({
            rows: 1,
            min_rows: 1,
            max_rows: 1,
            max_columns: 12,
        });
    });

    it("has the total and the estimate in two lines when compact, and no controls", async () => {
        const element = await card({ layout: "compact" }, monthBefore());
        expect(text(element, ".look-header .total")).toBe("€115.46");
        expect(text(element, ".look-sub")).toMatch(/^November 2026 · 500\.0 kWh · estimate €[\d.]+$/);
        expect(all(element, ".look-segment, .arrow, .estimate, .bill, button.column")).toHaveLength(0);
        expect(all(element, ".column")).toHaveLength(30);
    });

    it("is a line that opens the whole card, with what the line has read", async () => {
        const element = await card({ layout: "line", period: "day", title: "Electricity" }, hass());
        expect(text(element, ".look-line-main")).toBe("€3.77");
        expect(text(element, ".look-line")).toContain("today");
        const dialog = element.shadowRoot!.querySelector("dialog")!;
        dialog.showModal = () => dialog.setAttribute("open", "");
        all(element, ".look-line")[0].click();
        const inner = dialog.querySelector("utility-cost-card")!;
        await inner.updateComplete;
        expect(text(inner, ".total")).toBe("€3.77");
        expect(all(inner, ".look-segment")).toHaveLength(2);
        expect(text(inner, ".look-title")).toBe("Electricity");
        // The dialog's own card has a button that closes it, and the card off the page closes it too.
        expect(all(element, "ha-card .close")).toHaveLength(0);
        let closed = 0;
        dialog.close = () => {
            closed += 1;
            dialog.removeAttribute("open");
        };
        all(inner, ".look-header .close")[0].click();
        expect(closed).toBe(1);
        dialog.setAttribute("open", "");
        element.remove();
        expect(closed).toBe(2);
    });

    it("keeps the whole card open when a press in it ends beside it", async () => {
        const element = await card({ layout: "line" }, hass());
        all(element, ".look-line")[0].click();
        const dialog = element.shadowRoot!.querySelector("dialog")!;
        expect(dialog.open).toBe(true);
        const press = (target: Element, clientX: number) =>
            target.dispatchEvent(new PointerEvent("pointerdown", { clientX, bubbles: true }));
        press(dialog.firstElementChild!, 0);
        dialog.dispatchEvent(new MouseEvent("click", { clientX: 50 }));
        expect(dialog.open).toBe(true);
        press(dialog, 50);
        dialog.dispatchEvent(new MouseEvent("click", { clientX: 50 }));
        expect(dialog.open).toBe(false);
    });

    it("keeps a line's open dialog over a failure", async () => {
        let gone = false;
        const element = await card(
            { layout: "line" },
            hass([], () => {
                if (gone) throw { code: "not_found" };
                return site();
            }),
        );
        const dialog = element.shadowRoot!.querySelector("dialog")!;
        dialog.showModal = () => dialog.setAttribute("open", "");
        all(element, ".look-line")[0].click();
        gone = true;
        await (element as unknown as { read(): Promise<void> }).read();
        await element.updateComplete;
        expect(text(element, "ha-card")).toBe("Site not found");
        expect(element.shadowRoot!.querySelector("dialog")).toBe(dialog);
        expect(dialog.hasAttribute("open")).toBe(true);
    });

    it("shows the site's name as its title unless it has one, and none for a space", async () => {
        expect(text(await card({ title: "Electricity" }), ".look-title")).toBe("Electricity");
        expect(text(await card({ title: " " }), ".look-title")).toBe("");
    });

    it("shows a title given as a number", async () => {
        expect(text(await card({ title: 2026 as unknown as string }), ".look-title")).toBe("2026");
    });

    it("divides the room left over between its own parts, whatever another card puts among them", async () => {
        const config = { show_chart: false, show_bill: false, show_legend: false };
        const element = await card(config);
        const whole = all(element, "ha-card")[0];
        const own = costHeight({ type: "", ...config }, false, false);
        vi.spyOn(whole, "offsetWidth", "get").mockReturnValue(500);
        vi.spyOn(whole, "offsetHeight", "get").mockReturnValue(own + 10);
        whole.prepend(document.createElement("card-mod"));
        element.requestUpdate();
        await element.updateComplete;
        // Four gaps between the header, the switch, the total, the estimate and the share bar.
        expect(whole.style.getPropertyValue("--gap-grows")).toBe("2.5px");
    });

    it("opens the site's own sensors from the figures, and nothing for one that is disabled", async () => {
        const entity = (key: string, device: string) => ({
            entity_id: `sensor.${device}_${key}`,
            platform: "utility_cost_tracker",
            translation_key: key,
            device_id: device,
        });
        const from = {
            ...hass([], () => ({ ...site(), meter: { entity: "sensor.meter" } })),
            entities: Object.fromEntries(
                [entity("site_total_month", "other"), entity("site_total_month", "mine")].map((one) => [one.entity_id, one]),
            ),
            devices: { other: { config_entries: ["cabin"] }, mine: { config_entries: ["home"] } },
        } as unknown as HomeAssistant;
        const element = await card({}, from);
        const opened: string[] = [];
        element.addEventListener("hass-more-info", (event) => opened.push((event as CustomEvent).detail.entityId));
        all(element, ".tap").forEach((figure) => figure.click());
        await settled(element);
        expect(opened).toEqual(["sensor.mine_site_total_month", "sensor.meter"]);
        all(element, ".tap")[1].dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
        expect(opened).toHaveLength(3);
        // A sensor that comes with a changed registry is found, though the lookup is kept.
        element.hass = {
            ...from,
            entities: { ...from.entities, "sensor.mine_site_price": entity("site_price", "mine") },
        } as unknown as HomeAssistant;
        await settled(element);
        expect(all(element, ".tap")).toHaveLength(3);
    });
});

/** A site whose prices change by the quarter, at 15:40 with the meter's rows up to 15:35. */
function quarterly(slot = 15, kept = true): HomeAssistant {
    const minute = 60_000;
    const start = Date.parse("2026-11-25T12:00:00Z");
    const known = Array.from({ length: (6 * 60) / slot }, (_, index) => {
        const at = (minutes: number) => new Date(start + (index * slot + minutes) * minute).toISOString();
        return [at(0), at(slot), { energy: 10 + index, transfer: 5, total: 15 + index }];
    });
    return {
        ...hass(),
        callWS: async <T>(message: Record<string, unknown>) => {
            if (message.type === "utility_cost_tracker/site") {
                const whole = site();
                const hour = { start: "", consumption: 0.7, items: { spot: { amount: 0.07, tax: 0 } } };
                return { ...whole, meter: { entity: "sensor.meter" }, periods: { hour, ...whole.periods } } as T;
            }
            if (message.type === "utility_cost_tracker/prices") {
                return { known, ahead: [], predicted: [] } as T;
            }
            const from = Date.parse(message.start_time as string);
            const rows = Array.from({ length: 12 }, (_, index) => ({
                start: from + index * 5 * minute,
                end: from + (index + 1) * 5 * minute,
                change: 0.1,
            })).filter((row) => row.end < Date.now());
            return (message.period === "5minute" && kept ? { "sensor.meter": rows } : {}) as T;
        },
    };
}

describe("an hour", () => {
    it("is offered only where prices change within it, and drawn by their slots", async () => {
        const element = await card({ period: "hour", show_estimate: false }, quarterly());
        expect(all(element, ".look-segment").map((button) => button.textContent?.trim())).toEqual(["Hour", "Day", "Month"]);
        expect(all(element, ".column")).toHaveLength(4);
        expect(all(element, "button.column")).toHaveLength(0);
        expect(element.shadowRoot!.querySelector(".usage-line polyline")!.getAttribute("points")!.split(" ")).toHaveLength(7);
        const hourly = await card({ period: "hour", show_estimate: false }, quarterly(60));
        expect(all(hourly, ".look-segment").map((button) => button.textContent?.trim())).toEqual(["Day", "Month"]);
        expect(text(hourly, ".look-segment.on")).toBe("Month");
    });

    it("keeps its total and the chart's place when its parts are no longer kept", async () => {
        const element = await card({ period: "hour", show_estimate: false }, quarterly(15, false));
        all(element, ".arrow")[0].click();
        await settled(element);
        expect(text(element, ".look-message")).toBe("There is no finer history of this hour");
        expect(all(element, ".column")).toHaveLength(0);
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
        expect(text(element, ".now")).toBe("now 17.00 c/kWh");
        // Left out of the average paid, which stays the costs' own.
        expect(text(element, ".facts")).toContain("500.0 kWh · avg. 19.83 c/kWh");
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
        expect(text(element, ".now")).toBe("selling now 4.00 c/kWh");
        expect(text(element, ".facts")).toContain("sold 500.0 kWh · avg. 2.40 c/kWh");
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

    it("keeps the ticks as the card's own options, only those that differ from the defaults", async () => {
        const { form, changed } = await editor({ show_estimate: false });
        const data = (form as unknown as { data: { shown: string[] } }).data;
        expect(data.shown).not.toContain("show_estimate");
        const shown = [...data.shown.filter((part) => part !== "show_bill"), "show_estimate"];
        const saved = changed({ ...data, shown });
        expect(saved).toMatchObject({ show_bill: false });
        for (const name of ["shown", "show_estimate", "show_chart", "chart_rows", "layout"]) {
            expect(saved).not.toHaveProperty(name);
        }
    });

    it("offers the icon's picker only for an icon of one's own, and saves nothing of the utility's", async () => {
        const named = async (config: Record<string, unknown>) =>
            (await editor(config)).form.schema.map((entry) => entry.name).filter((name) => name.startsWith("icon"));
        expect(await named({})).toEqual(["icon_mode"]);
        expect(await named({ icon: "mdi:home" })).toEqual(["icon_mode", "icon"]);
        expect(await named({ icon_mode: "custom" })).toEqual(["icon_mode", "icon"]);
        const { form, changed } = await editor({ icon: "mdi:home" });
        const data = (form as unknown as { data: Record<string, unknown> }).data;
        expect(data.icon_mode).toBe("custom");
        const back = changed({ ...data, icon_mode: "auto" });
        expect(back).not.toHaveProperty("icon_mode");
        expect(back).not.toHaveProperty("icon");
        expect(changed({ ...data, icon_mode: "custom", icon: "" })).toMatchObject({ icon_mode: "custom" });
    });

    it("offers the line only what it shows, and leaves the rest of the settings as they are", async () => {
        const { form, changed } = await editor({ layout: "line", show_bill: false, chart_rows: 4 });
        const names = form.schema.map((entry) => entry.name);
        expect(names).not.toContain("chart_rows");
        expect(names).not.toContain("colors");
        const data = (form as unknown as { data: { shown: string[] } }).data;
        expect(data.shown).toEqual(["show_consumption", "show_estimate"]);
        expect(changed({ ...data, shown: ["show_consumption"] })).toMatchObject({
            layout: "line",
            show_bill: false,
            show_estimate: false,
            chart_rows: 4,
        });
    });
});
