/** A site's prices by slot as the price card shows them: the range drawn, the bars' parts, the match and the tiles. */
import { elementColor, sells } from "./cost";
import { periodStart } from "./periods";
import type { Site } from "./types";

export const HOUR_MS = 3_600_000;
export const DAY_MS = 24 * HOUR_MS;

/** A slot's start and end, and its prices with tax, per element and as `total`, in the price unit. */
type Row = [string, string, Record<string, number>];

/** What the integration's `utility_cost_tracker/prices` command hands over. */
export interface PriceRows {
    known: Row[];
    /** Predicted, from where the known prices end. */
    ahead: Row[];
    /** The total predicted for each slot, as last seen before its price came out. */
    predicted: [string, string, number][];
}

export interface Part {
    id: string;
    name: string;
    color: string;
    /** Whether a price sensor moves it. */
    moves: boolean;
}

export interface Slot {
    start: number;
    end: number;
    /** Of the parts shown. */
    total: number;
    /** Of all the parts, whichever are shown. */
    whole: number;
    prices: Record<string, number>;
}

export interface Prediction {
    start: number;
    end: number;
    total: number;
}

export interface Prices {
    /** The elements in the order they are named. Those that cost nothing per unit are left out. */
    parts: Part[];
    /** The same from the bars' bottom up: the ones a price sensor moves are on top. */
    stacked: Part[];
    known: Slot[];
    ahead: Slot[];
    predicted: Prediction[];
}

export interface Threshold {
    value: number;
    color: string;
}

/** On a site that sells, the prices are what its income elements pay. Elsewhere they are what its own meter costs. */
export function readPrices(site: Site, rows: PriceRows, colors: Record<string, string> = {}): Prices {
    const selling = sells(site);
    const elements = site.elements.filter((element) => Boolean(element.income) === selling);
    const slots = (from: Row[]) =>
        from.map(([start, end, prices]) => {
            const whole = selling ? elements.reduce((sum, element) => sum + (prices[element.id] ?? 0), 0) : prices.total;
            return { start: Date.parse(start), end: Date.parse(end), total: whole, whole, prices };
        });
    const known = slots(rows.known);
    const ahead = slots(rows.ahead);
    const priced = elements.filter((element) => [...known, ...ahead].some((slot) => slot.prices[element.id]));
    const parts = priced.map((element) => ({
        id: element.id,
        name: element.name,
        color: elementColor(site, element, colors),
        moves: site.items.some((item) => item.element === element.id && item.kind === "sensor"),
    }));
    return {
        parts,
        stacked: [...parts.filter((part) => !part.moves), ...parts.filter((part) => part.moves)],
        known,
        ahead,
        // What was predicted is the total, which on a site that sells isn't what is shown.
        predicted: selling ? [] : rows.predicted.map(([start, end, total]) => ({ start: Date.parse(start), end: Date.parse(end), total })),
    };
}

/** Whether the site has both elements a price sensor moves and others, so showing the former alone makes a difference. */
export function hasBoth(prices: Prices): boolean {
    return prices.parts.some((part) => part.moves) && prices.parts.some((part) => !part.moves);
}

/**
 * The prices of the elements a price sensor moves alone. What was predicted is the total, so the others' known prices
 * are taken off it.
 */
export function changingOnly(prices: Prices): Prices {
    const rest = (slot: Slot | undefined) =>
        prices.parts.filter((part) => !part.moves).reduce((sum, part) => sum + (slot?.prices[part.id] ?? 0), 0);
    const cut = (slot: Slot) => ({ ...slot, total: slot.total - rest(slot) });
    return {
        parts: prices.parts.filter((part) => part.moves),
        stacked: prices.stacked.filter((part) => part.moves),
        known: prices.known.map(cut),
        ahead: prices.ahead.map(cut),
        predicted: prices.predicted.flatMap((prediction) => {
            const slot = slotAt(prices.known, prediction.start);
            return slot ? [{ ...prediction, total: prediction.total - rest(slot) }] : [];
        }),
    };
}

export function slotAt<T extends { start: number; end: number }>(slots: T[], at: number): T | undefined {
    return slots.find((slot) => slot.start <= at && at < slot.end);
}

/**
 * The time the chart of known prices covers: whole hours back from the current one, or from the current slot when it is
 * longer, such as a day's, to whole hours ahead or the end of what is known.
 */
export function range(
    known: Slot[],
    now: number,
    past: number,
    future: number | undefined,
    zone: string | undefined,
): { from: number; to: number } {
    const base = underWay(known, now, zone);
    const end = known.at(-1)?.end ?? base;
    const from = Math.max(base - past * HOUR_MS, known[0]?.start ?? base);
    const to = future === undefined ? end : Math.min(base + future * HOUR_MS, end);
    return { from: Math.min(from, base), to: Math.max(to, base + HOUR_MS) };
}

/** The start of the hour under way, or of the slot under way when it is longer, such as a day's. */
export function underWay(known: Slot[], now: number, zone: string | undefined): number {
    return Math.min(periodStart("hour", now, zone), slotAt(known, now)?.start ?? Infinity);
}

export function within<T extends { start: number; end: number }>(slots: T[], from: number, to: number): T[] {
    return slots.filter((slot) => slot.end > from && slot.start < to);
}

/** The predictions of slots whose prices are known, cut to the range. */
export function matched(prices: Prices, from: number, to: number): Prediction[] {
    return within(prices.predicted, from, to)
        .filter((prediction) => within(prices.known, prediction.start, prediction.end).length)
        .map((prediction) => ({ ...prediction, start: Math.max(prediction.start, from), end: Math.min(prediction.end, to) }));
}

/**
 * What was predicted of the known prices from a moment on, as slots. The total is all that was kept of a prediction, so
 * what it differs by from the known price is put on the elements a price sensor moves, evenly if there are several.
 */
export function predictedSlots(prices: Prices, from: number): Slot[] {
    const movers = prices.parts.filter((part) => part.moves);
    return matched(prices, from, Infinity).map(({ start, end, total }) => {
        const slots = within(prices.known, start, end);
        const difference = total - meanPrice(slots, (slot) => slot.total);
        const shown = Object.fromEntries(prices.parts.map((part) => [part.id, meanPrice(slots, (slot) => slot.prices[part.id] ?? 0)]));
        for (const part of movers) {
            shown[part.id] += difference / movers.length;
        }
        return { start, end, total, whole: meanPrice(slots, (slot) => slot.whole) + difference, prices: shown };
    });
}

/** How much the predictions in the range missed by on average, each against the mean of the prices it stood for. */
export function meanMiss(prices: Prices, from: number, to: number): number | undefined {
    let sum = 0;
    let length = 0;
    for (const prediction of matched(prices, from, to)) {
        const slots = within(prices.known, prediction.start, prediction.end).map((slot) => ({
            total: slot.total,
            length: Math.min(slot.end, prediction.end) - Math.max(slot.start, prediction.start),
        }));
        const covered = slots.reduce((all, slot) => all + slot.length, 0);
        const mean = slots.reduce((all, slot) => all + slot.total * slot.length, 0) / covered;
        sum += Math.abs(prediction.total - mean) * covered;
        length += covered;
    }
    return length ? sum / length : undefined;
}

/** The mean of a price over slots, by their lengths. */
export function meanPrice(slots: Slot[], price: (slot: Slot) => number): number {
    const length = slots.reduce((sum, slot) => sum + slot.end - slot.start, 0);
    return slots.reduce((sum, slot) => sum + price(slot) * (slot.end - slot.start), 0) / length;
}

/** Slots one after another, such as the cheapest hour, and their mean. */
export interface Stretch {
    start: number;
    end: number;
    slots: Slot[];
    mean: number;
}

/**
 * The cheapest and the most expensive stretch of that many milliseconds among the slots, the earlier of two alike. A
 * stretch has whole slots, so one between two lengths is the longer. None when no slots in a row last as long.
 */
export function stretches(slots: Slot[], length: number): { cheapest?: Stretch; dearest?: Stretch } {
    const found: { cheapest?: Stretch; dearest?: Stretch } = {};
    let last = 0;
    for (let first = 0; first < slots.length; first++) {
        last = Math.max(last, first);
        while (last < slots.length - 1 && slots[last].end - slots[first].start < length && slots[last + 1].start === slots[last].end) {
            last++;
        }
        if (slots[last].end - slots[first].start < length) {
            continue;
        }
        const held = slots.slice(first, last + 1);
        const stretch = { start: held[0].start, end: slots[last].end, slots: held, mean: meanPrice(held, (slot) => slot.total) };
        if (!found.cheapest || stretch.mean < found.cheapest.mean - 1e-9) {
            found.cheapest = stretch;
        }
        if (!found.dearest || stretch.mean > found.dearest.mean + 1e-9) {
            found.dearest = stretch;
        }
    }
    return found;
}

/** The price that half of the time is under. */
export function medianPrice(slots: Slot[], price: (slot: Slot) => number): number {
    const sorted = [...slots].sort((a, b) => price(a) - price(b));
    const half = sorted.reduce((sum, slot) => sum + slot.end - slot.start, 0) / 2;
    let passed = 0;
    for (const [index, slot] of sorted.entries()) {
        passed += slot.end - slot.start;
        if (Math.abs(passed - half) < 1 && sorted[index + 1]) {
            return (price(slot) + price(sorted[index + 1])) / 2;
        }
        if (passed > half) {
            return price(slot);
        }
    }
    return NaN;
}

const MINUTE_MS = 60_000;
/** The lengths in minutes that the cheapest and the most expensive time can be looked for at. */
export const STRETCHES = [15, 30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 480, 600, 720];

/** The lengths in minutes the card's buttons go through: those of whole slots that fit in the time there is. */
export function stretchSteps(slots: Slot[]): number[] {
    if (!slots.length) {
        return [];
    }
    const slot = Math.max(...slots.map((one) => one.end - one.start)) / MINUTE_MS;
    const room = (slots.at(-1)!.end - slots[0].start) / MINUTE_MS;
    const steps = STRETCHES.filter((minutes) => minutes % slot === 0 && minutes <= room);
    return steps.length ? steps : [slot];
}

/** The thresholds with a value, the lowest first. */
export function sortedThresholds(thresholds: Threshold[] | undefined): Threshold[] {
    return (thresholds ?? []).filter((threshold) => Number.isFinite(threshold?.value)).sort((a, b) => a.value - b.value);
}

/** The colour of the highest threshold the price reaches. Under them all it is the lowest's. */
export function thresholdColor(sorted: Threshold[], price: number): string {
    const reached = sorted.filter((threshold) => price >= threshold.value).at(-1) ?? sorted[0];
    const color = reached?.color || "primary";
    return /^[a-z-]+$/.test(color) ? `var(--${color}-color)` : color;
}

/** An element's shade of a threshold's colour, the first the colour itself. */
export function shade(color: string, place: number): string {
    const share = Math.max(Math.round(100 * 0.6 ** place), 20);
    return place ? `color-mix(in srgb, ${color} ${share}%, var(--card-background-color, #fff))` : color;
}

/** The decimals that tell prices of this size apart. */
export function priceDigits(slots: Slot[]): number {
    const most = Math.max(0, ...slots.map((slot) => Math.abs(slot.total)));
    return most < 1 ? 4 : most < 10 ? 3 : 2;
}
