/**
 * What the card reads from Home Assistant: the site from the integration's command, and its history from the long-term
 * statistics the integration writes, an hourly running sum per item and for the consumption.
 */
import { RATE_DAYS, STATISTICS_DELAY_MS } from "./const";
import { add, atRate, emptyLedger } from "./cost";
import type { Ledger } from "./cost";
import type { HomeAssistant } from "./hass";
import { PARTS, hourOf, periodStart, shift } from "./periods";
import type { Period } from "./periods";
import type { PriceRows } from "./prices";
import type { Site } from "./types";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

interface Row {
    start: number;
    end: number;
    change?: number | null;
    sum?: number | null;
}
type Statistics = Record<string, Row[] | undefined>;
type Bucket = "5minute" | "hour" | "day" | "month";

/** The rows a period is read in. A week by its hours, though drawn by its days, for a finer line of consumption. */
const BUCKETS: Record<Period, Bucket> = { hour: "hour", day: "hour", week: "hour", month: "day", year: "day" };
const FIVE_MINUTES_MS = 300_000;

/** A stretch of the period and what was consumed in it, for the line over the chart's bars. */
interface Point {
    start: number;
    end: number;
    amount: number;
}

export interface Column {
    start: number;
    end: number;
    ledger: Ledger;
    /** Not started yet. */
    future: boolean;
    /** The one now is in. */
    current: boolean;
    /** The history began in the middle of it. */
    partial?: boolean;
}

export interface View {
    period: Period;
    from: number;
    to: number;
    /** The period now is in. */
    current: boolean;
    ledger: Ledger;
    /** The period in parts, for the chart. None for an hour whose prices or consumption are no longer kept so finely. */
    columns?: Column[];
    /** The consumption over the period, in stretches as short as the history has them. */
    line?: Point[];
    /** The whole previous period, when the site's history covers all of it. */
    previous?: Ledger;
    /** The previous period up to the point this one is at now. */
    previousSame?: Ledger;
    /**
     * What the rest of the period under way is estimated to hold. A month has it at the rate of the last days, and so have
     * an hour, a day and a week, by the hours and the prices known ahead. A day without those and a year have it as the
     * previous one went from the same point on. None without that history.
     */
    rest?: Ledger;
    /** Whether the rest is counted from the last days, and not from the previous period. */
    rated?: boolean;
    /** When the period under way gets its estimate, while the site's history is still too short for one. */
    estimateFrom?: number;
    /** How much of the period has passed, 0 to 1. */
    elapsed: number;
    /** Whether the history reaches the period before. */
    earlier: boolean;
}

/**
 * Keeps the statistics asked for, as nothing in them changes until an hour ends. They are asked again when it does, and
 * once more a little later, in case the hour's rows weren't written yet.
 */
export class StatisticsCache {
    private stamp = -1;
    private readonly asked = new Map<string, Promise<Statistics>>();

    public read(
        hass: HomeAssistant,
        now: number,
        ids: string[],
        from: number,
        to: number,
        period: Bucket,
        types: string[],
    ): Promise<Statistics> {
        // By the zone's own hour, which is where the rows are written and half an hour off UTC's in some zones.
        const hour = periodStart("hour", now, hass.config?.time_zone);
        const stamp = (hour / 60_000) * 2 + (now - hour >= STATISTICS_DELAY_MS ? 1 : 0);
        if (stamp !== this.stamp) {
            this.stamp = stamp;
            this.asked.clear();
        }
        // The meter's own rows come every five minutes, so they are asked again as often.
        const fresh = period === "5minute" ? Math.floor((now - STATISTICS_DELAY_MS) / FIVE_MINUTES_MS) : "";
        const key = [from, to, period, fresh, types.join(), ids.join()].join("|");
        let answer = this.asked.get(key);
        if (!answer) {
            answer = hass.callWS!<Statistics>({
                type: "recorder/statistics_during_period",
                start_time: new Date(from).toISOString(),
                end_time: new Date(to).toISOString(),
                statistic_ids: ids,
                period,
                types,
            });
            this.asked.set(key, answer);
            // A failed answer isn't kept, so the next refresh asks again.
            answer.catch(() => {
                if (this.asked.get(key) === answer) {
                    this.asked.delete(key);
                }
            });
        }
        return answer;
    }

    public clear(): void {
        this.asked.clear();
    }
}

/** What the statistics' rows that start in [from, to) add up to. A row that `cut` falls in counts for its part before it. */
function ledgerOf(site: Site, statistics: Statistics, from: number, to: number, cut = Infinity): Ledger {
    const sum = (id: string) => {
        let total = 0;
        for (const row of statistics[id] ?? []) {
            if (row.start < from || row.start >= to || row.start >= cut) {
                continue;
            }
            const share = row.end > cut ? (cut - row.start) / (row.end - row.start) : 1;
            total += (row.change ?? 0) * share;
        }
        return total;
    };
    const ledger = emptyLedger();
    for (const item of [...site.items, ...(site.removed ?? [])]) {
        ledger.items[item.id] = { amount: sum(item.cost_statistic), tax: sum(item.tax_statistic) };
    }
    ledger.consumption = sum(site.consumption_statistic);
    return ledger;
}

/**
 * What the running sums hold that no statistics row has yet: the hour that hasn't ended. The last sum written is taken
 * from the period's own rows where it has any, so the two can't disagree on whether an hour was written, and from
 * `before` for a statistic with no row in the period yet.
 */
function running(site: Site, rows: Statistics, before: Statistics): Ledger {
    const last = (id: string) => rows[id]?.at(-1)?.sum ?? before[id]?.at(-1)?.sum ?? 0;
    const ledger = emptyLedger();
    for (const item of site.items) {
        const sums = site.sums[item.id] ?? { amount: 0, tax: 0 };
        ledger.items[item.id] = { amount: sums.amount - last(item.cost_statistic), tax: sums.tax - last(item.tax_statistic) };
    }
    ledger.consumption = site.consumed - last(site.consumption_statistic);
    return ledger;
}

/** Whether the site's prices change within an hour, which is what makes an hour worth showing in parts. */
export function changesWithinHour(known: PriceRows["known"]): boolean {
    const last = known.at(-1);
    return last !== undefined && Date.parse(last[1]) - Date.parse(last[0]) < HOUR_MS;
}

/**
 * An hour by its price slots. The statistics have each item by the hour only, so an item's hour is divided by what was
 * consumed in each slot, and one whose price a sensor moves also by the price then. The parts add up to the hour. None
 * when the meter's five minutes or the prices no longer reach back to it.
 */
export function hourParts(
    site: Site,
    ledger: Ledger,
    used: Row[],
    known: PriceRows["known"],
    from: number,
    to: number,
    now: number,
): Column[] | undefined {
    const slots = known
        .map(([start, end, prices]) => ({ start: Date.parse(start), end: Date.parse(end), prices }))
        .filter((slot) => slot.start >= from && slot.end <= to);
    const rows = used.filter((row) => row.start >= from && row.start < to);
    const current = from <= now && now < to;
    if (slots[0]?.start !== from || slots.at(-1)!.end !== to || (!rows.length && !current)) {
        return undefined;
    }
    const amounts = slots.map((slot) =>
        rows.filter((row) => row.start >= slot.start && row.start < slot.end).reduce((sum, row) => sum + Math.max(row.change ?? 0, 0), 0),
    );
    const consumed = amounts.reduce((sum, amount) => sum + amount, 0);
    // Before the hour's first five minutes are written, all there is belongs to its first slot.
    const even = amounts.map((amount, index) => (consumed > 0 ? amount / consumed : index ? 0 : 1));
    const shares = (item: Site["items"][number]): number[] => {
        if (item.kind === "fixed_fee") {
            return even.map((_, index) => (index ? 0 : 1));
        }
        if (item.kind !== "sensor" || !(ledger.consumption > 0)) {
            return even;
        }
        // The element's price less what its constant items come to is what the sensor's items cost in the slot.
        const steady = site.items
            .filter((other) => other.element === item.element && other.kind === "constant")
            .map((other) => ledger.items[other.id] ?? { amount: 0, tax: 0 })
            .reduce((sum, amount) => sum + amount.amount + amount.tax, 0);
        const constant = (steady / ledger.consumption) * site.price_scale;
        const weights = slots.map((slot, index) => amounts[index] * ((slot.prices[item.element] ?? 0) - constant));
        const whole = weights.reduce((sum, weight) => sum + weight, 0);
        const size = weights.reduce((sum, weight) => sum + Math.abs(weight), 0);
        // Costs and income that all but cancel out would be divided by next to nothing.
        return Math.abs(whole) > 0.05 * size ? weights.map((weight) => weight / whole) : even;
    };
    const divided = [
        ...site.items.map((item) => ({ id: item.id, shares: shares(item) })),
        ...(site.removed ?? []).map((item) => ({ id: item.id, shares: even })),
    ];
    return slots.map((slot, index) => ({
        start: slot.start,
        end: slot.end,
        ledger: {
            items: Object.fromEntries(
                divided.map(({ id, shares: parts }) => {
                    const amount = ledger.items[id] ?? { amount: 0, tax: 0 };
                    return [id, { amount: amount.amount * parts[index], tax: amount.tax * parts[index] }];
                }),
            ),
            consumption: ledger.consumption * even[index],
        },
        future: slot.start > now,
        current: slot.start <= now && now < slot.end,
    }));
}

/**
 * The consumption over a period for the chart's line. A day comes from the meter's own statistics, which the recorder
 * keeps by five minutes for its last days, and anything else from the rows the period was read in.
 */
async function line(
    hass: HomeAssistant,
    cache: StatisticsCache,
    site: Site,
    period: Period,
    from: number,
    to: number,
    now: number,
    rows: Statistics,
    unwritten: number,
    since: number,
): Promise<Point[]> {
    const points = (found: Row[] | undefined) =>
        (found ?? [])
            .filter((row) => row.start >= from && row.start < to)
            .map((row) => ({ start: row.start, end: Math.min(row.end, now), amount: row.change ?? 0 }));
    if (period === "day" && site.meter) {
        const read = await cache.read(hass, now, [site.meter.entity], from, to, "5minute", ["change"]);
        // The meter's statistics reach further back than the site's history, and the bars don't.
        const fine = points(read[site.meter.entity]).filter((point) => point.start >= since);
        if (fine.length) {
            return fine;
        }
    }
    const coarse = points(rows[site.consumption_statistic]);
    if (unwritten > 0) {
        // The hour under way is in no row. By days, it belongs to the day's row, which is there once the day has an hour.
        const start = periodStart(BUCKETS[period] === "day" ? "day" : "hour", now, hass.config?.time_zone);
        const last = coarse.at(-1);
        if (last && last.start === start) {
            last.amount += unwritten;
        } else if (now - start >= FIVE_MINUTES_MS) {
            coarse.push({ start, end: now, amount: unwritten });
        }
    }
    // The first one is as long as there is history of it, or the hours before would thin it out.
    return coarse.map((point) => ({ ...point, start: Math.max(point.start, since) }));
}

function statisticIds(site: Site): string[] {
    const items = [...site.items, ...(site.removed ?? [])];
    return [...items.flatMap((item) => [item.cost_statistic, item.tax_statistic]), site.consumption_statistic];
}

/** Each item's known prices from now on: a slot's start and end, the currency per unit before tax, and the tax on it. */
type ItemPrices = Record<string, [string, string, number, number][]>;

/**
 * The rest of a period by the hours: each hour as that hour of the day went in the last days, and an item whose prices
 * are known ahead by its price and the consumption. Fixed fees are left to the caller.
 */
function byHours(site: Site, rows: Statistics, prices: ItemPrices, now: number, to: number, zone: string | undefined): Ledger {
    const usual = (id: string) => {
        const hours = new Array<number>(24).fill(0);
        for (const row of rows[id] ?? []) {
            hours[hourOf(row.start, zone)] += (row.change ?? 0) / RATE_DAYS;
        }
        return hours;
    };
    const stretches: { start: number; end: number; hour: number; share: number }[] = [];
    for (let start = now; start < to;) {
        const end = Math.min(periodStart("hour", start, zone) + HOUR_MS, to);
        stretches.push({ start, end, hour: hourOf(start, zone), share: (end - start) / HOUR_MS });
        start = end;
    }
    const sum = (id: string) => {
        const hours = usual(id);
        return (known: (start: number, end: number) => number) =>
            stretches.reduce((total, { start, end, hour, share }) => total + hours[hour] * (share - known(start, end)), 0);
    };
    const consumed = usual(site.consumption_statistic);
    const rest = emptyLedger();
    rest.consumption = sum(site.consumption_statistic)(() => 0);
    for (const item of [...site.items, ...(site.removed ?? [])]) {
        if ("kind" in item && item.kind === "fixed_fee") {
            continue;
        }
        const slots = (prices[item.id] ?? []).map(([start, end, amount, tax]) => ({
            start: Date.parse(start),
            end: Date.parse(end),
            amount,
            tax,
        }));
        const overlap = (slot: { start: number; end: number }, start: number, end: number) =>
            Math.max(Math.min(slot.end, end) - Math.max(slot.start, start), 0) / HOUR_MS;
        const known = (start: number, end: number) => slots.reduce((total, slot) => total + overlap(slot, start, end), 0);
        const priced = (of: "amount" | "tax") =>
            stretches.reduce(
                (total, { start, end, hour }) =>
                    total + consumed[hour] * slots.reduce((cost, slot) => cost + slot[of] * overlap(slot, start, end), 0),
                0,
            );
        rest.items[item.id] = {
            amount: sum(item.cost_statistic)(known) + priced("amount"),
            tax: sum(item.tax_statistic)(known) + priced("tax"),
        };
    }
    return rest;
}

/** None without a price sensor with a forecast, or when they can't be read, as the estimate then does without them. */
async function itemPrices(hass: HomeAssistant, entryId: string): Promise<ItemPrices> {
    try {
        return await hass.callWS!<ItemPrices>({ type: "utility_cost_tracker/item_prices", entry_id: entryId });
    } catch {
        return {};
    }
}

/** The periods short enough for the known prices to tell much of their rest. */
const PRICED: Period[] = ["hour", "day", "week"];

/** The period `offset` periods from the one now is in, with what the options need of its history. */
export async function loadView(
    hass: HomeAssistant,
    cache: StatisticsCache,
    site: Site,
    entryId: string,
    period: Period,
    offset: number,
    now: number,
    wants: { chart: boolean; previous: boolean; line?: boolean },
    known: PriceRows["known"] = [],
): Promise<View> {
    const zone = hass.config?.time_zone;
    const from = shift(period, periodStart(period, now, zone), offset, zone);
    const to = shift(period, from, 1, zone);
    const current = offset === 0;
    const since = site.since ? Date.parse(site.since) : now;
    const ids = statisticIds(site);
    const read = (start: number, end: number, bucket: Bucket, types = ["change"]) => cache.read(hass, now, ids, start, end, bucket, types);
    const view: View = {
        period,
        from,
        to,
        current,
        ledger: emptyLedger(),
        elapsed: Math.min(Math.max((now - from) / (to - from), 0), 1),
        earlier: from > since,
    };

    const part = PARTS[period];
    const counted = site.periods[period];
    const needsRows = !current || !counted || (wants.chart && part !== undefined);
    const rows = needsRows ? await read(from, to, BUCKETS[period], ["change", "sum"]) : {};
    // The last sum written, from the months since the history began, is a row or two however long the history.
    // Asked up to the hour's end, not to this minute, so the answer is kept until the hour's rows are written.
    const unwritten =
        current && needsRows
            ? running(site, rows, await read(since, periodStart("hour", now, zone) + HOUR_MS, "month", ["sum"]))
            : emptyLedger();
    if (current && counted) {
        view.ledger = { items: counted.items, consumption: counted.consumption };
    } else {
        view.ledger = add(ledgerOf(site, rows, from, to), unwritten);
    }
    if (wants.chart && part) {
        view.columns = [];
        const next = (start: number) => shift(part, start, 1, zone);
        for (let start = from; start < to; start = next(start)) {
            const end = next(start);
            const column: Column = {
                start,
                end,
                ledger: ledgerOf(site, rows, start, end),
                future: start > now,
                current: start <= now && now < end,
                partial: start < since && since < end,
            };
            if (column.current) {
                add(column.ledger, unwritten);
            }
            view.columns.push(column);
        }
        if (wants.line) {
            view.line = await line(hass, cache, site, period, from, to, now, rows, current ? unwritten.consumption : 0, since);
        }
    }

    if (wants.chart && period === "hour" && site.meter) {
        const entity = site.meter.entity;
        const used = (await cache.read(hass, now, [entity], from, to, "5minute", ["change"]))[entity] ?? [];
        view.columns = hourParts(site, view.ledger, used, known, from, to, now);
        if (wants.line && view.columns) {
            view.line = used
                .filter((row) => row.start >= from && row.start < to)
                .map((row) => ({ start: row.start, end: Math.min(row.end, now), amount: row.change ?? 0 }));
        }
    }

    if (!wants.previous) {
        return view;
    }
    const previousFrom = shift(period, from, -1, zone);
    // The same date and time a period back. A shorter month has none for a longer one's last days, and is whole by then.
    const cut = Math.min(shift(period, now, -1, zone), from);
    const splits = current && period !== "hour";
    if (previousFrom >= since) {
        const bucket: Bucket = period === "hour" || period === "day" ? "hour" : "day";
        const previous = await read(previousFrom, from, bucket);
        view.previous = ledgerOf(site, previous, previousFrom, from);
        if (current && period === "hour" && site.meter && view.columns) {
            // The hour before by its own parts up to the same minute, as the statistics have it only whole.
            const entity = site.meter.entity;
            const used = (await cache.read(hass, now, [entity], previousFrom, from, "5minute", ["change"]))[entity] ?? [];
            const parts = hourParts(site, view.previous, used, known, previousFrom, from, now);
            view.previousSame = parts?.reduce(
                (sum, slot) => add(sum, slot.ledger, Math.min(Math.max((cut - slot.start) / (slot.end - slot.start), 0), 1)),
                emptyLedger(),
            );
        }
        if (splits && bucket === "hour") {
            view.previousSame = ledgerOf(site, previous, previousFrom, from, cut);
        } else if (splits) {
            // Whole days up to the day the point falls in, and that day by its hours.
            const day = periodStart("day", cut, zone);
            const hours = await read(day, shift("day", day, 1, zone), "hour");
            view.previousSame = add(ledgerOf(site, previous, previousFrom, day), ledgerOf(site, hours, day, from, cut));
        }
    }
    // Whole days, so each hour of the day weighs the same in the rate.
    const today = periodStart("day", now, zone);
    const start = shift("day", today, -RATE_DAYS, zone);
    const prices = current && PRICED.includes(period) && start >= since ? await itemPrices(hass, entryId) : {};
    const ahead = Object.keys(prices).length > 0;
    if (current && (period === "hour" || period === "week" || period === "month" || ahead)) {
        if (start >= since && period === "hour") {
            // An hour's costs have no fees, as the shortest are charged by the day.
            view.rest = byHours(site, await read(start, today, "hour"), prices, now, to, zone);
            view.rated = true;
        } else if (start >= since) {
            const days = ledgerOf(site, await read(start, today, "day"), start, today);
            const toStart = Math.round((to - shift("day", today, 1, zone)) / DAY_MS);
            view.rest = atRate(site, days, (to - now) / (today - start), toStart / RATE_DAYS);
            view.rated = true;
            if (ahead) {
                const hours = byHours(site, await read(start, today, "hour"), prices, now, to, zone);
                // The fees stay as the days have them.
                view.rest = { items: { ...view.rest.items, ...hours.items }, consumption: hours.consumption };
            }
        } else {
            // The first midnight from the history's start, as the rate takes whole days only.
            const day = periodStart("day", since, zone);
            view.estimateFrom = shift("day", day < since ? shift("day", day, 1, zone) : day, RATE_DAYS, zone);
        }
    } else if (splits && cut < since) {
        view.estimateFrom = shift(period, since, 1, zone);
    } else if (splits) {
        // A day and a year borrow the previous one from the same point on: the rest of that day by its hours, then days.
        const day = periodStart("day", cut, zone);
        const next = shift("day", day, 1, zone);
        const hours = await read(day, next, "hour");
        view.rest = add(ledgerOf(site, hours, day, next), ledgerOf(site, hours, day, next, cut), -1);
        if (next < from) {
            add(view.rest, ledgerOf(site, await read(next, from, "day"), next, from));
        }
    }
    return view;
}
