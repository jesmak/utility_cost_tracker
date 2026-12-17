import type { LovelaceCardConfig } from "./hass";
import type { SizeConfig } from "./list-size";
import type { Period } from "./periods";

/** `auto` is the utility's icon, `custom` is `icon`, and no icon without one. */
export type IconMode = "auto" | "custom";
export const ICON_MODES: IconMode[] = ["auto", "custom"];

/** What both cards have. */
export interface SiteCardConfig extends LovelaceCardConfig, SizeConfig {
    /** The site's config entry. */
    site?: string;
    layout?: string;
    /** The site's name when left out. A title of spaces is none. */
    title?: string | null;
    icon_mode?: IconMode | null;
    /** The user's own icon, with `icon_mode: custom`. */
    icon?: string | null;
    /** The chart's height in a sections view's rows, its axis included. */
    chart_rows?: number | null;
}

/** An icon without a mode is the user's own. */
export function iconModeOf(config: SiteCardConfig | undefined): IconMode {
    return config?.icon_mode ?? (config?.icon?.trim() ? "custom" : "auto");
}

export type CostLayout = "full" | "compact" | "line";
export const COST_LAYOUTS: CostLayout[] = ["full", "compact", "line"];

/** How tax is shown: in every price, on a row of its own under prices before tax, or left out altogether. */
export type TaxMode = "included" | "separate" | "none";
export const TAX_MODES: TaxMode[] = ["included", "separate", "none"];

/** Which side of the bill counts up: the costs, or the income. */
export type Positive = "costs" | "income";
export const POSITIVES: Positive[] = ["costs", "income"];

/** Which of the bill's lines are shown under their elements: every item, only the picked ones, or none. */
export type Lines = "all" | "picked" | "none";
export const LINES: Lines[] = ["all", "picked", "none"];

/** The card's parts, each switched on or off. All are on unless set to false. */
export const PARTS_SHOWN = {
    show_price: true,
    show_periods: true,
    show_earlier: true,
    show_consumption: true,
    show_estimate: true,
    show_chart: true,
    show_usage: true,
    show_partial: true,
    show_share: true,
    show_bill: true,
    show_legend: true,
} as const;
export type Part = keyof typeof PARTS_SHOWN;

/**
 * The parts each layout has, in the order the card shows them. The consumption's line and the incomplete periods are
 * settings of the chart's.
 */
export const LAYOUT_PARTS: Record<CostLayout, Part[]> = {
    full: [
        "show_price",
        "show_periods",
        "show_earlier",
        "show_consumption",
        "show_estimate",
        "show_share",
        "show_chart",
        "show_bill",
        "show_legend",
    ],
    compact: ["show_consumption", "show_estimate", "show_share", "show_chart", "show_legend"],
    line: ["show_consumption", "show_estimate"],
};

export interface UtilityCostCardConfig extends SiteCardConfig, Partial<Record<Part, boolean>> {
    /** The whole card, a head of two lines with a chart, or one row that opens the whole card. */
    layout?: CostLayout;
    /** The period shown first. The month when left out, or the site's longest when it doesn't follow months. */
    period?: Period;
    tax?: TaxMode;
    /** Which side counts up. Income on a site that produces, costs elsewhere, when left out. */
    positive?: Positive;
    lines?: Lines;
    /** Elements left out of the card, and so of its total, chart and estimate, by their ids. */
    hidden_elements?: string[];
    /** Items given a colour of their own in the legend, the bars and the share bar, by their ids. */
    picked_items?: string[];
    /** Colours for elements, by their ids: Home Assistant's named colours or any CSS colours. Others keep the theme's. */
    colors?: Record<string, string>;
    /** The least the consumption line's scale reaches, per hour in the line's unit (kW for kWh). Higher use grows it. */
    consumption_soft_max?: number;
    /** The least the cost scale reaches, per hour in the currency, times the hours of a bar. Higher costs grow it. */
    cost_soft_max?: number;
}

export const SOFT_MAXES = ["consumption_soft_max", "cost_soft_max"] as const;

export function shows(config: UtilityCostCardConfig | undefined, part: Part): boolean {
    const offered = LAYOUT_PARTS[config?.layout ?? "full"];
    // What a layout has no place for isn't shown, whatever is set, so switching back finds it as it was.
    const placed = part === "show_usage" || part === "show_partial" ? offered.includes("show_chart") : offered.includes(part);
    return placed && (config?.[part] ?? PARTS_SHOWN[part]);
}

/** An amount before tax and the tax counted on it. */
export interface Amount {
    amount: number;
    tax: number;
}

export interface SiteElement {
    id: string;
    name: string;
    /** The tax rate in percent. */
    tax: number;
    /** What the site is paid, such as energy sold to the grid. */
    income?: boolean;
}

interface RemovedItem {
    id: string;
    name: string;
    cost_statistic: string;
    tax_statistic: string;
}

export interface SiteItem {
    id: string;
    element: string;
    name: string;
    /** `removed` for an item that is no longer in the site, whose kind is not known. */
    kind: "constant" | "sensor" | "fixed_fee" | "removed";
    fee_period: Period | null;
    cost_statistic: string;
    tax_statistic: string;
}

/** What the integration's `utility_cost_tracker/site` command hands over. */
export interface Site {
    name: string;
    utility: string | null;
    currency: string;
    unit: string | null;
    price_unit: string;
    /** How many of the price unit make one of the currency: 100 when prices are in hundredths. */
    price_scale: number;
    elements: SiteElement[];
    items: SiteItem[];
    /** Items removed from the site, whose statistics still hold what they cost in earlier periods. */
    removed?: RemovedItem[];
    consumption_statistic: string;
    /** The meter the site reads. */
    meter?: { entity: string };
    /** What each followed period has counted so far. */
    periods: Partial<Record<Period, { start: string; consumption: number; items: Record<string, Amount> }>>;
    /** The current price per unit with tax, per element and as `total`, in the price unit. */
    prices: Record<string, number | null>;
    /** The hour the statistics began in. */
    since: string | null;
    /** The statistics' running sums as they are now. */
    sums: Record<string, Amount>;
    consumed: number;
}
