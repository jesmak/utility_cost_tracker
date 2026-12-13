/**
 * Both cards' heights, from their configuration and what the site is made of, never from the card's width or the period
 * shown. A card takes whole rows of a sections view, and its charts have what the rows leave over.
 */
import { rowsHeight } from "./list-size";
import { tilesOf, showsPart } from "./price-types";
import type { UtilityPriceCardConfig } from "./price-types";
import { shows } from "./types";
import type { UtilityCostCardConfig } from "./types";

/** A row of a sections view with the gap under it, and the gap alone. */
const ROW_STEP_PX = 64;
const ROW_GAP_PX = 8;
/** The gap between a card's parts, and its padding and border top and bottom together, with the 16 px padding. */
export const PART_GAP = 12;
const EDGES = 2 * 16 + 2 * 1;

const HEADER = 32;
/** The line under the title, which starts 2 px higher than the title's row ends. */
const SUB = 14;
const SEGMENTS = 28;
/** The period's name and the total, and each line of small text under them. */
const TOTAL = 50;
const FACTS = 16;
export const ESTIMATE = 90;
const SHARE = 8;
/** The other side's bar under the share bar, with the gap over it. */
const AGAINST = 8;
export const CHART_HEADING = 18;
const STEPPER = 28;
export const TILE = 78;
export const TILE_GAP = 8;
/** The least of the bill or the legend that stays in view when the card is held lower than its content. */
export const LIST_LEAST = 48;

/** The most each of the bill's lines gives up of the 4 px or more around it. */
const LINE_GIVES = 3;

/**
 * What each of the bill's lines gives up for it to fit, or 0 when it fits as it is or scrolls anyway. What a bill that
 * scrolls has out of view is then worth scrolling to, never a few pixels.
 */
export function tightened(content: number, room: number, lines: number): number {
    const each = Math.max(content - room, 0) / lines;
    // A browser lays out in 1/64 px, and half of this goes on each side of a line.
    return each <= LINE_GIVES ? Math.ceil(each * 32) / 32 : 0;
}

/** The most a card without a chart adds around each of the bill's lines, both sides together, and to each gap. */
const LINE_GROWS = 16;
const GAP_GROWS = 12;

/** What each of the bill's lines and the gaps between the parts get of the room a card without a chart has left over. */
export function spread(spare: number, lines: number, gaps: number): { line: number; gap: number } {
    const line = lines ? Math.floor(Math.min(Math.max(spare, 0) / lines, LINE_GROWS) * 32) / 32 : 0;
    const left = Math.max(spare, 0) - line * lines;
    return { line, gap: gaps ? Math.min(left / gaps, GAP_GROWS) : 0 };
}

export const CHART_ROWS = [1, 2, 3, 4];
const DEFAULT_CHART_ROWS = 2;
/** The whole cost card's, whose chart has two scales and the legend over its bars. */
const DEFAULT_COST_ROWS = 3;
/** The prediction's chart has a heading too, which one row has no room for. */
export const PREDICTION_ROWS = [2, 3, 4];
export const DEFAULT_PREDICTION_ROWS = 2;

type Fill = "least" | "preferred";

/** A chart's height with its axis, and the heading of one that has it, so that a row more makes the card a row higher. */
export function chartHeight(rows: number): number {
    return rows * ROW_STEP_PX - PART_GAP;
}

export function defaultCostRows(config: UtilityCostCardConfig): number {
    return config.layout === "compact" ? DEFAULT_CHART_ROWS : DEFAULT_COST_ROWS;
}
export const DEFAULT_PRICE_ROWS = DEFAULT_CHART_ROWS;

/** What each of the cost card's parts takes but its list. `sides` is whether the site has both costs and income. */
function costParts(config: UtilityCostCardConfig, sides: boolean, fill: Fill): number[] {
    const chart = shows(config, "show_chart")
        ? [chartHeight(fill === "least" ? CHART_ROWS[0] : (config.chart_rows ?? defaultCostRows(config)))]
        : [];
    const share = shows(config, "show_share") ? [SHARE + (sides ? AGAINST : 0)] : [];
    if (config.layout === "compact") {
        return [HEADER + SUB, ...share, ...chart];
    }
    return [
        HEADER,
        ...(shows(config, "show_periods") ? [SEGMENTS] : []),
        TOTAL + (shows(config, "show_consumption") ? FACTS : 0) + (sides ? FACTS : 0),
        ...(shows(config, "show_estimate") ? [ESTIMATE] : []),
        ...share,
        ...chart,
    ];
}

/** What of a site decides which of the price card's parts there are. */
export interface PriceSite {
    /** The site has both elements a price sensor moves and others, so there is something to choose between. */
    both: boolean;
    /** The site's price sensors have a prediction. */
    predicted: boolean;
}

function priceParts(config: UtilityPriceCardConfig, site: PriceSite, fill: Fill): number[] {
    const tiles = Math.ceil(tilesOf(config).length / 2);
    const rows = (set: number | null | undefined, options: number[], preferred: number) =>
        chartHeight(fill === "least" ? options[0] : (set ?? preferred));
    const prediction = showsPart(config, "show_prediction") && site.predicted;
    return [
        HEADER + SUB,
        ...(showsPart(config, "show_toggle") && site.both ? [SEGMENTS] : []),
        ...(showsPart(config, "show_chart") ? [rows(config.chart_rows, CHART_ROWS, DEFAULT_PRICE_ROWS)] : []),
        ...(hasStepper(config) ? [STEPPER] : []),
        // Counted two to a row, as on a narrow card. A wider one has them in one, and its charts are so much higher.
        ...(tiles ? [tiles * TILE + (tiles - 1) * TILE_GAP] : []),
        ...(prediction ? [rows(config.prediction_rows, PREDICTION_ROWS, DEFAULT_PREDICTION_ROWS)] : []),
    ];
}

/** Whether the card has the buttons that change the length looked for, which need a tile that shows the result. */
export function hasStepper(config: UtilityPriceCardConfig): boolean {
    return showsPart(config, "show_stepper") && (showsPart(config, "show_cheapest") || showsPart(config, "show_dearest"));
}

const sum = (parts: number[]) => EDGES + parts.reduce((total, part) => total + part, 0) + PART_GAP * Math.max(parts.length - 1, 0);

/** The cost card's height without its list, and the list's gap with it when it has one. */
export function costHeight(config: UtilityCostCardConfig, sides: boolean, list: boolean, fill: Fill = "preferred"): number {
    return sum(costParts(config, sides, fill)) + (list ? PART_GAP : 0);
}

export function priceHeight(config: UtilityPriceCardConfig, site: PriceSite, fill: Fill = "preferred"): number {
    return sum(priceParts(config, site, fill));
}

/** The whole rows of a sections view that hold that many pixels. */
export function rowsFor(pixels: number): number {
    return Math.max(1, Math.ceil((pixels + ROW_GAP_PX) / ROW_STEP_PX - 1e-9));
}

export function wholeRowsFor(pixels: number): number {
    return rowsHeight(rowsFor(pixels));
}

/** A number of rows a chart can have, or none. */
export function validChartRows(rows: number | null | undefined, options: number[]): boolean {
    return rows === undefined || rows === null || options.includes(rows);
}
