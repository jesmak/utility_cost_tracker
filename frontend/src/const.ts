/** Replaced at build time with the integration's version from manifest.json. */
declare const __CARD_VERSION__: string;

export const CARD_VERSION = __CARD_VERSION__;

export const DOMAIN = "utility_cost_tracker";

/** How often the card asks for the site again. The integration counts every reading, but tells no one. */
export const REFRESH_MS = 60_000;

/** How often the prices are asked for again. A new day's come once a day. */
export const PRICES_MS = 5 * 60_000;

/**
 * How long after the hour the statistics are asked again. The integration writes an ended hour at the first minute of
 * the next, and the recorder stores it a moment later.
 */
export const STATISTICS_DELAY_MS = 90_000;

/** How many whole days before today give the rate a week's and a month's estimate counts the rest of the period at. */
export const RATE_DAYS = 14;

/** An icon per utility, as the integration's sensors have. */
export const ICONS: Record<string, string> = {
    electricity: "mdi:lightning-bolt",
    electricity_production: "mdi:solar-power",
    water: "mdi:water",
    gas: "mdi:fire",
    district_heating: "mdi:radiator",
    other: "mdi:cash",
};

/** A period's icon in the switch, where the names don't fit. */
export const PERIOD_ICONS: Record<string, string> = {
    hour: "mdi:clock-outline",
    day: "mdi:calendar-today",
    week: "mdi:calendar-week",
    month: "mdi:calendar-month",
    year: "mdi:calendar-blank",
};

/** The names of the elements' main colours in turn, as Home Assistant names its colours (`--<name>-color`). */
export const ELEMENT_COLOR_NAMES = ["primary", "purple", "success", "warning"];
const FALLBACKS = ["#03a9f4", "#926bc7", "#43a047", "#ffa600"];

/** The elements' main colours, in turn. Each can be changed in a theme. */
export const ELEMENT_COLORS = ELEMENT_COLOR_NAMES.map(
    (name, index) => `var(--utility-cost-color-${index + 1}, var(--${name}-color, ${FALLBACKS[index]}))`,
);

/** The name of the colour every income element has unless one is picked, so income looks the same on every site. */
export const INCOME_COLOR_NAME = "success";
export const INCOME_COLOR = "var(--utility-cost-income-color, var(--success-color, #43a047))";
