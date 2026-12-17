import type { Threshold } from "./prices";
import type { SiteCardConfig } from "./types";

export type PriceLayout = "full" | "line";
export const PRICE_LAYOUTS: PriceLayout[] = ["full", "line"];

/** The price card's parts in its order, each switched on or off. All but the median are on unless set to false. */
export const PRICE_PARTS = [
    "show_toggle",
    "show_current",
    "show_split",
    "show_chart",
    "show_match",
    "show_stepper",
    "show_cheapest",
    "show_mean",
    "show_median",
    "show_dearest",
    "show_prediction",
    "show_price_legend",
] as const;
export type PricePart = (typeof PRICE_PARTS)[number];

/** The figures of the known prices ahead, each a tile of its own. */
export type Tile = "cheapest" | "mean" | "median" | "dearest";
const TILES: Tile[] = ["cheapest", "mean", "median", "dearest"];

export function tilesOf(config: UtilityPriceCardConfig): Tile[] {
    return TILES.filter((tile) => showsPart(config, `show_${tile}`));
}

/** What the bars are coloured by: the elements they are made of, or the price against the thresholds. */
export type ColorBy = "elements" | "thresholds";
export const COLOR_BY: ColorBy[] = ["elements", "thresholds"];

/** What is shown: all the site's elements, or the ones a price sensor moves alone. */
export type Scope = "all" | "changing";
export const SCOPES: Scope[] = ["all", "changing"];

/** Where the prediction's chart starts: where the known prices end, now, or where the chart of known prices ends. */
export type PredictionStart = "known_end" | "now" | "chart_end";
export const PREDICTION_STARTS: PredictionStart[] = ["known_end", "now", "chart_end"];

export const DEFAULT_HOURS_PAST = 6;
export const DEFAULT_HOURS_FUTURE = 24;
/** The length in minutes the cheapest and the most expensive time are looked for at first. */
export const DEFAULT_STRETCH = 60;

export interface UtilityPriceCardConfig extends SiteCardConfig, Partial<Record<PricePart, boolean>> {
    /** The whole card, or one row that opens it. */
    layout?: PriceLayout;
    /** The prediction's chart's height in a sections view's rows, its heading and axis included. */
    prediction_rows?: number | null;
    /** How many minutes in a row the cheapest and the most expensive time are, before the card's own buttons change it. */
    stretch_minutes?: number;
    /** The hours shown before the current one. */
    hours_past?: number;
    /** The hours shown from the current one on, which the tiles are counted from too. */
    hours_future?: number;
    /** The most days of the prediction shown, the first day included. All when left out. */
    prediction_days?: number;
    /** The least the charts' scales reach, in the site's price unit, so that low prices look low. */
    price_soft_max?: number;
    /** Where the chart above ends when left out, or without it, where the known prices end. */
    prediction_start?: PredictionStart;
    /** Whether a prediction's chart that starts now has the known prices, rather than what was predicted of them. */
    show_known_prices?: boolean;
    color_by?: ColorBy;
    /** Whether the icon takes the colour of the threshold the price now reaches. Left out, it does. */
    icon_color?: boolean | null;
    /** Colours for elements, by their ids: Home Assistant's named colours or any CSS colours. Others keep the theme's. */
    colors?: Record<string, string>;
    /** What is shown first, or always without the toggle. */
    scope?: Scope;
    thresholds?: Threshold[];
    /** The element whose price the thresholds judge, by its id. The total when left out. */
    threshold_element?: string;
    /** Whether the bars coloured by thresholds are split by element, in shades of the threshold's colour. */
    split_thresholds?: boolean;
    /** Whether only the element judged takes the threshold's colour in a split bar, and the others are grey. */
    grey_others?: boolean;
}

/** Whether a chart is drawn, the prediction's only when there is one. */
export function showsCharts(config: UtilityPriceCardConfig | undefined): boolean {
    return showsPart(config, "show_chart") || showsPart(config, "show_prediction");
}

/** Where the prediction's chart starts. Without the chart above, it can't start where that ends. */
export function predictionStart(config: UtilityPriceCardConfig): PredictionStart {
    const start = config.prediction_start ?? "chart_end";
    return start === "chart_end" && !showsPart(config, "show_chart") ? "known_end" : start;
}

/** Whether the bars are split by element. */
export function splitsBars(config: UtilityPriceCardConfig | undefined): boolean {
    return config?.color_by !== "thresholds" || Boolean(config.split_thresholds);
}

/** Whether the current price's split is shown, which goes by the charts' bars when there are any. */
export function showsSplit(config: UtilityPriceCardConfig | undefined): boolean {
    return showsPart(config, "show_split") && (!showsCharts(config) || splitsBars(config));
}

export function showsPart(config: UtilityPriceCardConfig | undefined, part: PricePart): boolean {
    return config?.[part] ?? part !== "show_median";
}
