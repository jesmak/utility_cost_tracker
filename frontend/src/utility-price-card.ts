/**
 * A dashboard card for one site's prices: the price now, the known prices as bars with what was predicted of them, the
 * cheapest and the most expensive time of a length that can be changed in the card, the average and the median, and the
 * prediction further ahead. Every part is switched on or off in the editor, and the line layout is one row that opens
 * the whole card.
 */
import { css, html, nothing, svg } from "lit";
import type { CSSResultGroup, PropertyValues, SVGTemplateResult, TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { DOMAIN, PRICES_MS } from "./const";
import type { HomeAssistant } from "./hass";
import { browserLanguage, translate } from "./localize/localize";
import { nothingToShow, segments } from "./look";
import { clock, hourOf, periodStart, shift } from "./periods";
import { LEGEND_SHARE, NUMBER_GAP, NUMBER_HEIGHT, PLOT_SIDE, alongBars, labelFits, numbersRoom } from "./plot";
import "./price-editor";
import {
    COLOR_BY,
    DEFAULT_HOURS_FUTURE,
    DEFAULT_HOURS_PAST,
    DEFAULT_STRETCH,
    PREDICTION_STARTS,
    PRICE_LAYOUTS,
    SCOPES,
    predictionStart,
    showsCharts,
    showsPart,
    showsSplit,
    splitsBars,
    tilesOf,
} from "./price-types";
import type { Scope, Tile, UtilityPriceCardConfig } from "./price-types";
import {
    DAY_MS,
    HOUR_MS,
    STRETCHES,
    changingOnly,
    hasBoth,
    matched,
    meanMiss,
    meanPrice,
    medianPrice,
    predictedSlots,
    priceDigits,
    range,
    readPrices,
    shade,
    slotAt,
    sortedThresholds,
    stretchSteps,
    stretches,
    thresholdColor,
    underWay,
    within,
} from "./prices";
import type { Part, Prediction, PriceRows, Prices, Slot, Stretch } from "./prices";
import { decimals, niceUp } from "./scale";
import { SiteCard, firstSite } from "./site-card";
import type { Trouble } from "./site-card";
import {
    CHART_HEADING,
    CHART_ROWS,
    DEFAULT_PREDICTION_ROWS,
    DEFAULT_PRICE_ROWS,
    PREDICTION_ROWS,
    TILE,
    TILE_GAP,
    chartHeight,
    hasStepper,
    priceHeight,
    rowsFor,
    validChartRows,
} from "./size";
import type { PriceSite } from "./size";
import { cardStyles } from "./styles";
import type { Site } from "./types";

/** How often the line of now moves. */
const TICK_MS = 60_000;
/** The fewest bars drawn without a gap between them, as there is no room for one. */
const DENSE_FROM = 150;
const MINUTE_MS = 60_000;
/** How far past the bars a line across the whole plot is drawn, which the plot then cuts. */
const BEYOND = 100;
/** A missing price, which holds the place of one. */
const DASH = "–";
/** The card's own options of versions before 2.0.0. */
const REMOVED_OPTIONS = ["show_tiles"];

type ChartName = "known" | "ahead";

/** What a tile tells, and what it lights in the chart: a stretch of bars, or a price as a line across. */
interface Figure {
    price?: number;
    /** What of the prices the threshold's colour goes by. */
    slots: Slot[];
    stretch?: Stretch;
}

/** The prices as the card's settings and the moment have them. */
interface Shown {
    site: Site;
    prices: Prices;
    /** The site has both elements a price sensor moves and others. */
    both: boolean;
    scope: Scope;
    digits: number;
    current?: Slot;
    /** The time the chart of known prices covers, its slots, and those from now on, which the tiles are counted from. */
    from: number;
    to: number;
    slots: Slot[];
    left: Slot[];
    /** When the known prices end, once they have. */
    ended?: number;
    /** The lengths the buttons go through, and the one looked for, in minutes. */
    steps: number[];
    length: number;
    figures: Record<Tile, Figure>;
}

export class UtilityPriceCard extends SiteCard<UtilityPriceCardConfig> {
    @state() private rows?: PriceRows;
    @state() private now = Date.now();
    /** The bar a popup is open on, by its chart and its start. */
    @state() private pointed?: { chart: ChartName; start: number };
    /** What the switch is set to, until the page is loaded again. */
    @state() private picked?: Scope;
    /** The length picked with the buttons, in minutes, until the page is loaded again. */
    @state() private length?: number;
    /** The tile under the pointer and the one pressed, which is lit in the chart until it is pressed again. */
    @state() private hovered?: Tile;
    @state() private pinned?: Tile;

    private timer?: number;
    private asked = 0;

    public static getConfigElement(): HTMLElement {
        return document.createElement("utility-price-card-editor");
    }

    public static getStubConfig(hass?: HomeAssistant): Promise<Record<string, unknown>> {
        return firstSite(hass);
    }

    public setConfig(config: UtilityPriceCardConfig): void {
        if (!config) {
            this.fail("invalid_configuration");
        }
        this.checkShared(config, PRICE_LAYOUTS, REMOVED_OPTIONS, rowsFor(priceHeight(config, { both: false, predicted: false }, "least")));
        if (!validChartRows(config.prediction_rows, PREDICTION_ROWS)) {
            this.fail("invalid_option", ["prediction_rows"]);
        }
        if (config.stretch_minutes != null && !STRETCHES.includes(config.stretch_minutes)) {
            this.fail("invalid_stretch");
        }
        if ([config.hours_past, config.hours_future].some((hours) => hours != null && !(Number.isFinite(hours) && hours >= 0))) {
            this.fail("invalid_hours");
        }
        if (config.prediction_days != null && !(Number.isInteger(config.prediction_days) && config.prediction_days > 0)) {
            this.fail("invalid_prediction_days");
        }
        if (config.price_soft_max != null && !(Number.isFinite(config.price_soft_max) && config.price_soft_max > 0)) {
            this.fail("invalid_price_soft_max");
        }
        if (config.prediction_start != null && !PREDICTION_STARTS.includes(config.prediction_start)) {
            this.fail("invalid_prediction_start");
        }
        if (config.color_by != null && !COLOR_BY.includes(config.color_by)) {
            this.fail("invalid_color_by");
        }
        if (config.icon_color != null && typeof config.icon_color !== "boolean") {
            this.fail("invalid_option", ["icon_color"]);
        }
        if (config.scope != null && !SCOPES.includes(config.scope)) {
            this.fail("invalid_scope");
        }
        if (config.thresholds != null && !Array.isArray(config.thresholds)) {
            this.fail("invalid_thresholds");
        }
        if (config.site !== this.config?.site) {
            this.site = undefined;
            this.rows = undefined;
            this.failed = undefined;
            this.pointed = undefined;
        }
        if (config.scope !== this.config?.scope) {
            this.picked = undefined;
        }
        if (config.stretch_minutes !== this.config?.stretch_minutes) {
            this.length = undefined;
        }
        // YAML reads a title such as 2026 as a number.
        this.config = config.title == null ? config : { ...config, title: String(config.title) };
    }

    public connectedCallback(): void {
        super.connectedCallback();
        this.now = Date.now();
        this.timer = window.setInterval(() => {
            this.now = Date.now();
            // After a failure every minute, as a restart is soon over.
            if (this.failed || this.now - this.asked >= PRICES_MS) {
                void this.read();
            }
        }, TICK_MS);
    }

    public disconnectedCallback(): void {
        super.disconnectedCallback();
        window.clearInterval(this.timer);
        this.pointed = undefined;
        this.hovered = undefined;
    }

    protected willUpdate(changed: PropertyValues): void {
        const before = changed.get("config") as UtilityPriceCardConfig | undefined;
        if ((changed.has("config") && before?.site !== this.config?.site) || (changed.has("hass") && !changed.get("hass"))) {
            void this.read();
        }
    }

    protected adopt(other: this): void {
        this.site = other.site;
        this.rows = other.rows;
    }

    protected touchedElsewhere(): void {
        this.pointed = undefined;
    }

    // ---- Height ----

    /** What of the site decides the card's parts. Until it has been read, it is taken to have them all. */
    private kind(): PriceSite {
        const { site, rows } = this;
        if (!site || !rows) {
            return { both: true, predicted: true };
        }
        return { both: hasBoth(readPrices(site, rows)), predicted: rows.ahead.length > 0 || rows.predicted.length > 0 };
    }

    protected ownHeight(): number {
        return priceHeight(this.config ?? ({} as UtilityPriceCardConfig), this.kind());
    }

    protected leastHeight(): number {
        return priceHeight(this.config ?? ({} as UtilityPriceCardConfig), this.kind(), "least");
    }

    protected measure(): void {
        super.measure();
        this.spread(this.ownHeight());
    }

    // ---- Data ----

    protected async read(): Promise<void> {
        const hass = this.hass;
        const entry = this.config?.site;
        if (!hass?.callWS || !entry || !this.isConnected) {
            return;
        }
        const read = ++this.reads;
        this.asked = Date.now();
        try {
            const [site, rows] = await Promise.all([
                hass.callWS<Site>({ type: `${DOMAIN}/site`, entry_id: entry }),
                hass.callWS<PriceRows>({ type: `${DOMAIN}/prices`, entry_id: entry }),
            ]);
            if (read !== this.reads) {
                return;
            }
            this.site = site;
            this.rows = rows;
            this.failed = undefined;
            this.now = Date.now();
        } catch (error) {
            if (read !== this.reads) {
                return;
            }
            const missing = (error as { code?: string })?.code === "not_found";
            // What was read earlier stays in view over a passing failure, such as a restart.
            this.failed = missing ? "not_found" : "unavailable";
            if (missing) {
                this.rows = undefined;
            }
        }
    }

    private shown(site: Site, rows: PriceRows): Shown | undefined {
        const config = this.config!;
        const everything = readPrices(site, rows, config.colors);
        if (!everything.known.length) {
            return undefined;
        }
        // Without both kinds of elements there is nothing to choose between.
        const both = hasBoth(everything);
        const scope = (both && showsPart(config, "show_toggle") ? this.picked : undefined) ?? config.scope ?? "all";
        const prices = both && scope === "changing" ? changingOnly(everything) : everything;
        const { known } = prices;
        const { from, to } = range(
            known,
            this.now,
            config.hours_past ?? DEFAULT_HOURS_PAST,
            config.hours_future ?? DEFAULT_HOURS_FUTURE,
            this.zone(),
        );
        const left = within(known, this.now, to);
        const steps = stretchSteps(left);
        const asked = this.length ?? config.stretch_minutes ?? DEFAULT_STRETCH;
        // The length asked for, or the next one the slots make.
        const length = steps.find((minutes) => minutes >= asked) ?? steps.at(-1) ?? asked;
        const { cheapest, dearest } = stretches(left, length * MINUTE_MS);
        const price = (of: (slots: Slot[], price: (slot: Slot) => number) => number) =>
            left.length ? of(left, (slot) => slot.total) : undefined;
        const end = known.at(-1)!.end;
        return {
            site,
            prices,
            both,
            scope,
            digits: priceDigits([...everything.known, ...everything.ahead]),
            current: slotAt(known, this.now),
            from,
            to,
            slots: within(known, from, to),
            left,
            ended: end <= this.now ? end : undefined,
            steps,
            length,
            figures: {
                cheapest: { price: cheapest?.mean, slots: cheapest?.slots ?? [], stretch: cheapest },
                mean: { price: price(meanPrice), slots: left },
                median: { price: price(medianPrice), slots: left },
                dearest: { price: dearest?.mean, slots: dearest?.slots ?? [], stretch: dearest },
            },
        };
    }

    // ---- The layouts ----

    protected render(): TemplateResult | typeof nothing {
        if (!this.hass || !this.config) {
            return nothing;
        }
        const shown = this.site && this.rows ? this.shown(this.site, this.rows) : undefined;
        return this.card(this.isLine() ? this.row(shown) : this.full(shown), shown ? undefined : this.unpriced());
    }

    /** Why there are no prices to show. Nothing while they are read. */
    private unpriced(): Trouble | undefined {
        // Only a price sensor gives a site prices by slot, so without one there is nothing to wait for.
        return this.rows && !this.site?.items.some((item) => item.kind === "sensor")
            ? { kind: "missing", text: "no_price_sensor" }
            : this.rows
              ? { kind: "unavailable", text: "no_prices" }
              : this.trouble("no_prices");
    }

    private row(shown?: Shown): TemplateResult {
        if (!shown) {
            return this.line(DASH, []);
        }
        const { current, figures, site } = shown;
        const { stretch } = figures.cheapest;
        return this.line(
            html`<span style=${this.tint(current)}>${this.price(shown, current?.total)}</span> ${site.price_unit}`,
            stretch && showsPart(this.config, "show_cheapest")
                ? [
                      {
                          long: `${this.tileName("cheapest", shown.length).toLocaleLowerCase(this.language())} ${this.slotLabel(stretch)}`,
                          short: this.slotStart(stretch),
                          icon: "mdi:arrow-down",
                      },
                  ]
                : [],
            this.iconColor(current),
        );
    }

    private full(shown?: Shown): TemplateResult {
        const config = this.config!;
        const current = shown?.current;
        const toggled = showsPart(config, "show_toggle") && (shown?.both ?? true);
        return html`${this.head(
                showsPart(config, "show_current")
                    ? this.tappable(
                          this.sensor("site_price"),
                          html`<span style=${this.tint(current)}>${this.price(shown, current?.total)}</span>
                              <small>${shown?.site.price_unit}</small>`,
                          "big",
                      )
                    : nothing,
                this.iconColor(current),
            )}
            <div class="look-sub">${this.told(shown)}</div>
            ${
                toggled
                    ? segments(
                          (shown ? SCOPES : []).map((value) => ({
                              value,
                              name: value === "all" ? this.text("card.whole_price") : this.movers(shown!),
                              icon: value === "all" ? "mdi:sigma" : "mdi:chart-line-variant",
                          })),
                          shown?.scope,
                          (value) => {
                              this.picked = value;
                              this.pointed = undefined;
                          },
                      )
                    : nothing
            }
            ${this.charts(shown)}`;
    }

    private movers(shown: Shown): string {
        return readPrices(shown.site, this.rows!)
            .parts.filter((part) => part.moves)
            .map((part) => part.name)
            .join(", ");
    }

    /**
     * The line under the title: the time the price now is for, and with it the whole price when only the changing one is
     * shown, or the price by element. Once the known prices have ended, it says so.
     */
    private told(shown?: Shown): TemplateResult | string {
        if (!shown) {
            return DASH;
        }
        const { current, prices, site } = shown;
        if (shown.ended !== undefined) {
            const time = this.format(shown.ended, { day: "numeric", month: "numeric", hour: "numeric", minute: "2-digit" });
            return this.text("card.prices_ended").replace("{time}", time);
        }
        if (!current) {
            return DASH;
        }
        const price = (value: number) => html`<b>${this.price(shown, value)}</b>`;
        const more =
            shown.both && shown.scope === "changing"
                ? html` · ${this.text("card.whole_price").toLocaleLowerCase(this.language())} ${price(current.whole)} ${site.price_unit}`
                : showsSplit(this.config) && prices.parts.length > 1
                  ? prices.parts.map((part) => html` · ${part.name} ${price(current.prices[part.id] ?? 0)}`)
                  : nothing;
        return html`<span title=${site.price_unit}>${this.times(current)}${more}</span>`;
    }

    /** The chart of known prices, the tiles under it and the prediction's chart. */
    private charts(shown?: Shown): TemplateResult {
        const config = this.config!;
        const charted = showsPart(config, "show_chart");
        const predicted = showsPart(config, "show_prediction") && this.kind().predicted;
        const rows = (set: number | null | undefined, preferred: number) => chartHeight(set ?? preferred);
        const knownHeight = rows(config.chart_rows, DEFAULT_PRICE_ROWS);
        const aheadHeight = rows(config.prediction_rows, DEFAULT_PREDICTION_ROWS);
        if (!shown) {
            return html`${charted ? this.empty("known", knownHeight) : nothing} ${hasStepper(config) ? this.stepper() : nothing}
            ${this.tiles()} ${predicted ? this.empty("ahead", aheadHeight) : nothing}`;
        }
        const { prices, from, to } = shown;
        const knownEnd = prices.known.at(-1)!.end;
        // The prediction's chart has the known prices left from its start on, or what was predicted of them.
        const start = predictionStart(config);
        const begin = start === "now" ? underWay(prices.known, this.now, this.zone()) : start === "chart_end" ? to : knownEnd;
        const knownToo = start !== "now" || (config.show_known_prices ?? true);
        const left = shown.ended !== undefined ? [] : knownToo ? within(prices.known, begin, Infinity) : predictedSlots(prices, begin);
        const all = [...left, ...prices.ahead];
        const aheadFrom = left.length && knownToo ? begin : all[0]?.start;
        const ahead = predicted ? this.limited(all, aheadFrom) : [];
        const known = knownToo ? ahead.filter((slot) => left.includes(slot)) : [];
        const boundary = known.at(-1)?.end;
        const match = showsPart(config, "show_match");
        const predictions = match ? matched(prices, from, to) : [];
        const further = match && boundary !== undefined ? matched(prices, aheadFrom, boundary) : [];
        const miss = predictions.length || further.length ? meanMiss(prices, from, Math.max(to, boundary ?? to)) : undefined;
        // The first chart has the legend, which tells the colours of both. Without the prediction's heading, the miss is in it.
        const legend = showsPart(config, "show_price_legend")
            ? this.legend(shown, (charted && predictions.length > 0) || further.length > 0, predicted ? undefined : miss)
            : nothing;
        return html`${charted ? this.chart("known", knownHeight, shown, shown.slots, predictions, from, to, legend) : nothing}
        ${hasStepper(config) ? this.stepper(shown) : nothing} ${this.tiles(shown)}
        ${
            !predicted
                ? nothing
                : ahead.length
                  ? this.chart(
                        "ahead",
                        aheadHeight,
                        shown,
                        ahead,
                        further,
                        aheadFrom,
                        ahead.at(-1)!.end,
                        charted ? nothing : legend,
                        boundary,
                        miss,
                    )
                  : this.empty("ahead", aheadHeight, this.text("card.no_prediction"))
        }`;
    }

    /** A chart's frame with nothing in it, while the prices are read or there is no prediction. */
    private empty(name: ChartName, height: number, text?: string): TemplateResult {
        return html`<div class="chart ${name}" style="flex-basis: ${height}px">
            ${name === "ahead" ? this.chartHeading(this.text("card.prediction")) : nothing}
            <div class="frame">
                <div class="look-plot">
                    ${text ? nothingToShow("mdi:cloud-off-outline", text, { middle: true, beside: this.low }) : nothing}
                </div>
            </div>
            <div class="axis"></div>
        </div>`;
    }

    private chartHeading(name: string, miss?: string): TemplateResult {
        const [before, after] = this.text("card.miss").split("{price}");
        return html`<div class="chart-heading">
            <span>${name}</span>${miss === undefined ? nothing : html`<span>${before}<b>${miss}</b>${after}</span>`}
        </div>`;
    }

    // ---- The tiles ----

    /** The buttons that change the length the cheapest and the most expensive time are looked for at. */
    private stepper(shown?: Shown): TemplateResult {
        const at = shown ? shown.steps.indexOf(shown.length) : -1;
        const button = (by: number, icon: string, key: string) => {
            const next = at < 0 ? undefined : shown!.steps[at + by];
            return html`<button
                type="button"
                ?disabled=${next === undefined}
                title=${this.text(key)}
                aria-label=${this.text(key)}
                @click=${() => (this.length = next)}
            >
                <ha-icon .icon=${icon}></ha-icon>
            </button>`;
        };
        return html`<div class="length">
            <span>${this.text("card.length")}</span>
            <div class="stepper">
                ${button(-1, "mdi:minus", "card.shorter")}<b>${this.lasting(shown?.length ?? this.config!.stretch_minutes ?? DEFAULT_STRETCH)}</b>${button(1, "mdi:plus", "card.longer")}
            </div>
        </div>`;
    }

    private tiles(shown?: Shown): TemplateResult | typeof nothing {
        const tiles = tilesOf(this.config!);
        return tiles.length
            ? html`<div class="tiles of-${tiles.length} ${showsCharts(this.config) ? "" : "alone"}">
                  ${tiles.map((tile) => this.tile(tile, shown))}
              </div>`
            : nothing;
    }

    private tileName(tile: Tile, length: number): string {
        return this.text(`card.${tile}`).replace("{length}", this.lasting(length));
    }

    /** A figure of the prices from now to the chart's end. With the chart, the tile lights what it tells of there. */
    private tile(tile: Tile, shown?: Shown): TemplateResult {
        const figure = shown?.figures[tile];
        const name = this.tileName(tile, shown?.length ?? this.config!.stretch_minutes ?? DEFAULT_STRETCH);
        const when = !figure?.slots.length
            ? DASH
            : figure.stretch
              ? this.slotLabel(figure.stretch)
              : this.text("card.until").replace("{time}", this.slotStart({ start: shown!.left.at(-1)!.end, end: shown!.left.at(-1)!.end }));
        const color =
            figure?.slots.length && this.tinted()
                ? `color: ${thresholdColor(
                      sortedThresholds(this.config?.thresholds),
                      meanPrice(figure.slots, (slot) => this.judgedPrice(slot)),
                  )}`
                : nothing;
        const content = html`<span class="tile-name" title=${name}>${name}</span>
            <span class="tile-value"
                ><span style=${color}>${this.price(shown, figure?.price)}</span><small>${shown?.site.price_unit}</small></span
            >
            <span class="tile-when" title=${when}>${when}</span>`;
        if (!showsPart(this.config, "show_chart") || figure?.price === undefined) {
            return html`<div class="tile">${content}</div>`;
        }
        const pinned = this.pinned === tile;
        return html`<button
            type="button"
            class="tile ${pinned ? "on" : ""}"
            aria-pressed=${pinned}
            @pointerenter=${(event: PointerEvent) => event.pointerType !== "touch" && (this.hovered = tile)}
            @pointerleave=${() => (this.hovered = undefined)}
            @click=${() => {
                this.pinned = pinned ? undefined : tile;
                this.hovered = undefined;
            }}
        >
            ${content}
        </button>`;
    }

    /** What the tile hovered or pressed lights in the chart. */
    private lit(shown: Shown): Figure | undefined {
        const tile = this.hovered ?? this.pinned;
        return tile && tilesOf(this.config!).includes(tile) ? shown.figures[tile] : undefined;
    }

    // ---- The charts ----

    /** The prediction's chart's first days from its start on, as many as are set. */
    private limited(ahead: Slot[], from = ahead[0]?.start): Slot[] {
        const days = this.config?.prediction_days;
        if (!days || !ahead.length) {
            return ahead;
        }
        const end = shift("day", periodStart("day", from, this.zone()), days, this.zone());
        return ahead.filter((slot) => slot.start < end);
    }

    /** Whether there are thresholds to colour the figures by. */
    private tinted(): boolean {
        return this.config?.color_by === "thresholds" && sortedThresholds(this.config.thresholds).length > 0;
    }

    /** The icon's colour, by the threshold the price now reaches. */
    private iconColor(current: Slot | undefined): string | undefined {
        return current && this.tinted() && this.config?.icon_color !== false ? this.threshold(current) : undefined;
    }

    /** The colour of a figure of one slot. */
    private tint(slot: Slot | undefined): string | typeof nothing {
        return slot && this.tinted() ? `color: ${this.threshold(slot)}` : nothing;
    }

    /** A chart's scale of round steps. */
    private scale(prices: Prices, slots: Slot[], predictions: Prediction[], legend: boolean) {
        const high = (slot: Slot) => Math.max(slot.total, this.stack(prices, slot).up);
        const low = (slot: Slot) => Math.min(slot.total, -this.stack(prices, slot).down);
        // The soft max keeps low prices low on the scale. A price over it raises the scale as usual.
        const top = Math.max(this.config!.price_soft_max ?? 0, ...slots.map(high), ...predictions.map((prediction) => prediction.total));
        const bottom = Math.max(0, ...slots.map((slot) => -low(slot)), ...predictions.map((prediction) => -prediction.total));
        // The scale ends under zero where the prices do, as a whole step for a dip would take its room from the rest.
        const step = niceUp((top + bottom) / 3);
        // Under the legend it ends as far over the prices as the legend needs, if not at a step further up already.
        const clear = legend ? (top + bottom) / (1 - Math.min(this.headroom, LEGEND_SHARE)) - bottom : 0;
        const end = Math.max(step ? Math.ceil(top / step - 1e-9) * step : 0, clear);
        const above = step ? Math.floor(end / step + 1e-9) : 0;
        const below = step ? Math.floor(bottom / step + 1e-9) : 0;
        const ticks = Array.from({ length: above + below + 1 }, (_, index) => above - index);
        return { step, end, bottom, ticks };
    }

    private chart(
        name: ChartName,
        height: number,
        shown: Shown,
        slots: Slot[],
        predictions: Prediction[],
        from: number,
        to: number,
        legend: TemplateResult | typeof nothing,
        /** Where the known prices at the prediction's start end. */
        boundary?: number,
        miss?: number,
    ): TemplateResult {
        const { prices, site } = shown;
        const { step, end, bottom, ticks } = this.scale(prices, slots, predictions, legend !== nothing);
        // Zero goes without saying, and the first number says the unit.
        const numbers = step ? ticks.filter((tick) => tick !== 0) : [];
        const span = end + bottom || 1;
        const place = (value: number) => ((end - value) / span) * 100;
        // Those the legend covers are left out, and the unit is said by the next.
        const covered = legend === nothing ? 0 : this.covered * 100;
        const told = numbers.filter((tick) => !covered || place(tick * step) >= covered);
        const edge = (tick: number) => place(tick * step) < 0.01 || place(tick * step) > 99.99;
        const across = (at: number) => ((at - from) / (to - from)) * 1000;
        const gap = slots.length < DENSE_FROM ? 0.16 : 0;
        const pointed = this.pointed?.chart === name ? slots.find((slot) => slot.start === this.pointed!.start) : undefined;
        const lit = name === "known" ? this.lit(shown) : undefined;
        const { stretch } = lit ?? {};
        // Without a prediction, the known prices are all the prediction's chart has.
        const mixed = boundary !== undefined && boundary < to;
        const guesses = name === "ahead" && (boundary === undefined || mixed);
        const band = (slot: { start: number; end: number }, kind: string) => {
            const start = across(Math.max(slot.start, from));
            return svg`<rect class=${kind} x=${start} y="0" height="100" width=${across(Math.min(slot.end, to)) - start} />`;
        };
        return html`<div class="chart ${name} ${mixed ? "mixed" : ""}" style="flex-basis: ${height}px">
            ${
                name === "ahead"
                    ? this.chartHeading(
                          this.text(guesses ? "card.prediction" : "card.price_chart"),
                          miss === undefined ? undefined : `${this.price(shown, miss)} ${site.price_unit}`,
                      )
                    : nothing
            }
            <div class="frame">
                <div
                    class="look-plot plot"
                    role="img"
                    aria-label=${this.text(guesses ? "card.prediction_chart" : "card.price_chart")}
                    @pointerdown=${(event: PointerEvent) => this.point(event, name, slots, from, to)}
                    @pointermove=${(event: PointerEvent) => this.point(event, name, slots, from, to)}
                    @pointerleave=${(event: PointerEvent) => {
                        // A finger lifted leaves the popup to be read, until a tap elsewhere.
                        if (event.pointerType !== "touch") {
                            this.pointed = undefined;
                        }
                    }}
                >
                    <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
                        ${mixed ? svg`<rect class="settled" x=${-BEYOND} y="0" width=${BEYOND + across(boundary!)} height="100" />` : nothing}
                        ${ticks
                            .filter((tick) => !edge(tick))
                            .map((tick) => {
                                const y = place(tick * step);
                                return svg`<line class="grid ${tick === 0 ? "zero" : ""}" x1=${-BEYOND} x2=${1000 + BEYOND} y1=${y} y2=${y} />`;
                            })}
                        ${this.midnights(from, to).map(
                            (at) => svg`<line class="midnight" x1=${across(at)} x2=${across(at)} y1="0" y2="100" />`,
                        )}
                        ${stretch ? band(stretch, "lit") : nothing}
                        ${slots.map((slot) => {
                            const left = across(Math.max(slot.start, from));
                            const whole = across(Math.min(slot.end, to)) - left;
                            const start = left + (whole * gap) / 2;
                            const width = whole * (1 - gap);
                            const dim = stretch
                                ? slot.start < stretch.start || slot.start >= stretch.end
                                    ? "dim"
                                    : ""
                                : name === "known" && slot.end <= this.now
                                  ? "past"
                                  : "";
                            const guess = name === "ahead" && slot.start >= (boundary ?? from);
                            return svg`<g class="${dim} ${guess ? "guess" : ""} ${gap ? "" : "dense"}">${this.bar(prices, slot, start, width, place)}</g>`;
                        })}
                        ${pointed ? band(pointed, "pointed") : nothing} ${this.predictedLine(predictions, across, place)}
                        ${
                            lit && !stretch && lit.price !== undefined
                                ? svg`<line class="level" x1=${-BEYOND} x2=${1000 + BEYOND} y1=${place(lit.price)} y2=${place(lit.price)} />`
                                : nothing
                        }
                        ${mixed ? svg`<line class="boundary" x1=${across(boundary!)} x2=${across(boundary!)} y1="0" y2="100" />` : nothing}
                        ${
                            this.now >= from && this.now < to
                                ? svg`<line class="now-line" x1=${across(this.now)} x2=${across(this.now)} y1="0" y2="100" />`
                                : nothing
                        }
                    </svg>
                    <div class="numbers" aria-hidden="true">
                        <i
                            data-room=${numbersRoom(
                                numbers.map((tick) => this.number(tick * step, decimals(step))),
                                site.price_unit,
                            )}
                        ></i>
                        ${told.map((tick, index) => html`<span class="look-plate" style="top: ${`min(${place(tick * step)}%, 100% - ${NUMBER_HEIGHT + 2 * NUMBER_GAP}px)`}">${this.number(tick * step, decimals(step))}${index ? nothing : ` ${site.price_unit}`}</span>`)}
                    </div>
                    ${legend}
                </div>
                ${pointed ? this.tip(guesses && pointed.start >= (boundary ?? from), shown, pointed, predictions, from, across((pointed.start + pointed.end) / 2) / 1000) : nothing}
            </div>
            <div class="axis" aria-hidden="true">
                ${this.axis(from, to)
                    .filter((tick) => labelFits(across(tick.at) / 1000, tick.label))
                    .map((tick) => html`<span style="left: ${across(tick.at) / 10}%">${tick.label}</span>`)}
            </div>
        </div>`;
    }

    /** How far a bar's parts reach over and under zero. Unsplit, it is the total alone. */
    private stack(prices: Prices, slot: Slot): { up: number; down: number } {
        if (!splitsBars(this.config)) {
            return { up: Math.max(slot.total, 0), down: Math.max(-slot.total, 0) };
        }
        const values = prices.stacked.map((part) => slot.prices[part.id] ?? 0);
        return {
            up: values.reduce((sum, value) => sum + Math.max(value, 0), 0),
            down: values.reduce((sum, value) => sum + Math.max(-value, 0), 0),
        };
    }

    /** A part's colour in a slot's bar. */
    private color(prices: Prices, slot: Slot, part: Part): string {
        if (this.config?.color_by !== "thresholds") {
            return part.color;
        }
        const judged = this.judged(prices);
        const others = prices.parts.filter((other) => !judged.includes(other));
        if (this.config.grey_others && others.includes(part)) {
            return shade("var(--secondary-text-color)", others.indexOf(part) + 1);
        }
        const place = this.config.grey_others ? judged.indexOf(part) : prices.parts.indexOf(part);
        return shade(this.threshold(slot), place);
    }

    /** The parts the thresholds judge: the element chosen, otherwise the ones a price sensor moves, as the rest hardly change. */
    private judged(prices: Prices): Part[] {
        const chosen = prices.parts.filter((part) => part.id === this.config?.threshold_element);
        return chosen.length ? chosen : prices.parts.filter((part) => part.moves);
    }

    /** The threshold's colour of a slot, by the element chosen or by the site's whole price, whatever is shown of it. */
    private threshold(slot: Slot): string {
        return thresholdColor(sortedThresholds(this.config?.thresholds), this.judgedPrice(slot));
    }

    private judgedPrice(slot: Slot): number {
        const judged = this.config?.threshold_element;
        return judged && judged in slot.prices ? slot.prices[judged] : slot.whole;
    }

    private bar(prices: Prices, slot: Slot, x: number, width: number, place: (value: number) => number): SVGTemplateResult[] {
        const rect = (low: number, high: number, color: string) =>
            svg`<rect x=${x} width=${width} y=${place(high)} height=${place(low) - place(high)} style="fill: ${color}" />`;
        if (!splitsBars(this.config)) {
            const color = this.threshold(slot);
            return [rect(Math.min(slot.total, 0), Math.max(slot.total, 0), color)];
        }
        let up = 0;
        let down = 0;
        const rects = prices.stacked.map((part) => {
            const value = slot.prices[part.id] ?? 0;
            const color = this.color(prices, slot, part);
            if (value >= 0) {
                up += value;
                return rect(up - value, up, color);
            }
            down += value;
            return rect(down, down - value, color);
        });
        // With parts on both sides of zero, what they come to is marked.
        const y = place(slot.total);
        return up > 0 && down < 0 ? [...rects, svg`<line class="net" x1=${x} x2=${x + width} y1=${y} y2=${y} />`] : rects;
    }

    /** What was predicted, as steps, broken where a stretch has no prediction. */
    private predictedLine(
        predictions: Prediction[],
        across: (at: number) => number,
        place: (value: number) => number,
    ): SVGTemplateResult | typeof nothing {
        if (!predictions.length) {
            return nothing;
        }
        let end: number | undefined;
        const path = predictions
            .map((prediction) => {
                const y = place(prediction.total).toFixed(2);
                const step = `${end === prediction.start ? "L" : "M"}${across(prediction.start).toFixed(2)} ${y}L${across(prediction.end).toFixed(2)} ${y}`;
                end = prediction.end;
                return step;
            })
            .join("");
        return svg`<path class="predicted-edge" d=${path} /><path class="predicted" d=${path} />`;
    }

    private tip(guess: boolean, shown: Shown, slot: Slot, predictions: Prediction[], from: number, across: number): TemplateResult {
        const { prices, site } = shown;
        const price = (value: number) => `${this.price(shown, value)} ${site.price_unit}`;
        const predicted = slotAt(predictions, Math.max(slot.start, from));
        const difference = predicted ? slot.total - predicted.total : 0;
        // On the bar's far side from the nearer edge, so it is never cut by the card.
        const side = across < 0.5 ? `left: ${across * 100 + 2}%` : `right: ${(1 - across) * 100 + 2}%`;
        return html`<div class="look-tip tip" style=${side} aria-hidden="true">
            <b>${this.slotLabel(slot, true)}</b>
            ${
                prices.parts.length > 1
                    ? prices.parts.map(
                          (part) =>
                              html`<span
                                  ><span
                                      >${
                                          splitsBars(this.config)
                                              ? html`<i class="dot" style="background: ${this.color(prices, slot, part)}"></i>`
                                              : nothing
                                      }${part.name}</span
                                  ><span>${price(slot.prices[part.id] ?? 0)}</span></span
                              >`,
                      )
                    : nothing
            }
            <span class=${prices.parts.length > 1 ? "rule" : ""}
                ><span>${this.text(guess ? "card.prediction" : "card.total")}</span><b>${price(slot.total)}</b></span
            >
            ${
                predicted
                    ? html`<span class="rule"><span>${this.text("card.predicted")}</span><span>${price(predicted.total)}</span></span>
                          <span
                              ><span>${this.text("card.difference")}</span
                              ><span>${difference < 0 ? "−" : "+"}${price(Math.abs(difference))}</span></span
                          >`
                    : nothing
            }
        </div>`;
    }

    private legend(shown: Shown, predicted: boolean, miss?: number): TemplateResult | typeof nothing {
        const { prices, site } = shown;
        const entries: { color: string; name: string }[] = [];
        if (this.config?.color_by === "thresholds") {
            const sorted = sortedThresholds(this.config.thresholds);
            if (sorted.length > 1) {
                // A limit that is a whole number is written as one.
                const limit = (value: number) => (Number.isInteger(value) ? this.number(value, 0) : this.price(shown, value));
                sorted.forEach((threshold, index) => {
                    const next = sorted[index + 1]?.value;
                    const name =
                        index === 0
                            ? `< ${limit(next!)}`
                            : next === undefined
                              ? `≥ ${limit(threshold.value)} ${site.price_unit}`
                              : `${limit(threshold.value)}–${limit(next)}`;
                    entries.push({ color: thresholdColor(sorted, threshold.value), name });
                });
            }
            if (splitsBars(this.config) && prices.parts.length > 1) {
                // Grey ones are as in the bars, and the part judged goes without, as the thresholds' colours are its own.
                const judged = this.judged(prices);
                const named = this.config.grey_others ? prices.parts.filter((part) => !judged.includes(part)) : prices.parts;
                named.forEach((part, index) =>
                    entries.push({
                        color: shade("var(--secondary-text-color)", this.config?.grey_others ? index + 1 : index),
                        name: part.name,
                    }),
                );
            }
        } else if (prices.parts.length > 1) {
            entries.push(...prices.parts);
        }
        if (!entries.length && !predicted) {
            return nothing;
        }
        const missed = miss === undefined ? "" : ` ±${this.price(shown, miss)}`;
        return html`<div class="look-plate look-legend">
            ${entries.map((entry) => html`<span><i class="dot" style="background: ${entry.color}"></i>${entry.name}</span>`)}
            ${predicted ? html`<span><i class="dash"></i>${this.text("card.predicted_legend")}${missed}</span>` : nothing}
        </div>`;
    }

    /** Follows a mouse over the bars, and a finger from its touch on. */
    private point(event: PointerEvent, chart: ChartName, slots: Slot[], from: number, to: number): void {
        const at = from + alongBars(event) * (to - from);
        const slot = slotAt(slots, at);
        if (slot?.start !== this.pointed?.start || chart !== this.pointed?.chart) {
            this.pointed = slot && { chart, start: slot.start };
        }
    }

    // ---- Texts ----

    private price(shown: Shown | undefined, value: number | undefined): string {
        return shown && value !== undefined ? this.number(value, shown.digits) : DASH;
    }

    /** A length in minutes, in hours and what is over them. */
    private lasting(minutes: number): string {
        const part = (key: string, count: number) => (count ? this.text(`card.${key}`).replace("{number}", String(count)) : "");
        return [part("hours", Math.floor(minutes / 60)), part("minutes", minutes % 60)].filter(Boolean).join(" ");
    }

    private midnights(from: number, to: number): number[] {
        const found: number[] = [];
        for (let at = shift("day", periodStart("day", from, this.zone()), 1, this.zone()); at < to; at = shift("day", at, 1, this.zone())) {
            found.push(at);
        }
        return found;
    }

    /** The hours under the bars, with the day's name at midnight. Over four days or more, the days' names in their middles. */
    private axis(from: number, to: number): { at: number; label: string }[] {
        const zone = this.zone();
        if (to - from >= 4 * DAY_MS) {
            const bounds = [from, ...this.midnights(from, to), to];
            return bounds
                .slice(1)
                .map((end, index) => ({ start: bounds[index], end }))
                .filter(({ start, end }) => end - start > (to - from) / 16)
                .map(({ start, end }) => ({ at: (start + end) / 2, label: this.format(start, { weekday: "short" }) }));
        }
        const step = [1, 2, 3, 6, 12].find((hours) => (to - from) / (hours * HOUR_MS) <= 8) ?? 24;
        const ticks: { at: number; label: string }[] = [];
        const first = periodStart("hour", from, zone);
        for (let at = first < from ? first + HOUR_MS : first; at < to; at += HOUR_MS) {
            const hour = hourOf(at, zone);
            if (hour % step === 0) {
                ticks.push({ at, label: this.format(at, hour === 0 ? { weekday: "short" } : { hour: "numeric" }) });
            }
        }
        return ticks;
    }

    private times(slot: { start: number; end: number }): string {
        return `${this.time(slot.start)}–${this.time(slot.end)}`;
    }

    /** A slot's times with its day, unless it is today. `dated` has the date too, and a slot of a day is its day alone. */
    private slotLabel(slot: { start: number; end: number }, dated = false): string {
        if (slot.end - slot.start >= DAY_MS - HOUR_MS) {
            return this.day(slot.start);
        }
        const day = dated ? this.day(slot.start) : this.today(slot.start) ? "" : this.format(slot.start, { weekday: "short" });
        return `${day} ${this.times(slot)}`.trim();
    }

    /** When a slot starts, with its day unless it is today. */
    private slotStart(slot: { start: number; end: number }): string {
        const time = this.time(slot.start);
        return this.today(slot.start) ? time : `${this.format(slot.start, { weekday: "short" })} ${time}`;
    }

    private today(at: number): boolean {
        return periodStart("day", at, this.zone()) === periodStart("day", this.now, this.zone());
    }

    private day(at: number): string {
        return this.format(at, { weekday: "short", day: "numeric", month: "numeric" });
    }

    private time(at: number): string {
        return clock(at, this.language(), this.zone());
    }

    public static get styles(): CSSResultGroup {
        return [
            cardStyles,
            css`
                .length {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 8px;
                    height: 28px;
                    font-size: 13px;
                    white-space: nowrap;
                    color: var(--secondary-text-color);
                }
                .length > span {
                    min-width: 0;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                .stepper {
                    flex: none;
                    display: flex;
                    align-items: center;
                    box-sizing: border-box;
                    height: 28px;
                    border: 1px solid var(--divider-color);
                    border-radius: 14px;
                    overflow: hidden;
                    --mdc-icon-size: 16px;
                }
                .stepper b {
                    min-width: 72px;
                    text-align: center;
                }
                .stepper button {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    width: 32px;
                    height: 26px;
                }
                .stepper button ha-icon {
                    display: flex;
                }
                .stepper button:disabled {
                    opacity: 0.3;
                }
                .stepper button:focus-visible {
                    outline: 2px solid var(--primary-color);
                    outline-offset: -2px;
                    border-radius: 14px;
                }
                .tiles {
                    display: grid;
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: ${TILE_GAP}px;
                }
                .tiles.of-1 {
                    grid-template-columns: minmax(0, 1fr);
                }
                /* In one row, as a chart takes the height this leaves. Without charts they stay in two. */
                ha-card:not(.narrow) .tiles.of-3:not(.alone) {
                    grid-template-columns: repeat(3, minmax(0, 1fr));
                }
                .narrow .tiles.of-3 > :last-child,
                .tiles.of-3.alone > :last-child {
                    grid-column: 1 / -1;
                }
                .tile {
                    box-sizing: border-box;
                    min-width: 0;
                    height: ${TILE}px;
                    padding: 8px 10px;
                    border-radius: 12px;
                    background: var(--utility-ground);
                    text-align: start;
                    white-space: nowrap;
                }
                .tile > span {
                    display: block;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                .tile-name,
                .tile-when {
                    font-size: 12px;
                    line-height: 16px;
                    color: var(--secondary-text-color);
                }
                /* The unit wraps out of view when it doesn't fit beside its number. */
                .tile > .tile-value {
                    display: flex;
                    flex-wrap: wrap;
                    align-items: baseline;
                    column-gap: 4px;
                    height: 30px;
                    font-size: 24px;
                    line-height: 30px;
                    font-variant-numeric: tabular-nums;
                }
                .tile-value small {
                    font-size: 12px;
                    color: var(--secondary-text-color);
                }
                button.tile:focus-visible {
                    outline: 2px solid var(--primary-color);
                    outline-offset: 1px;
                }
                .tile.on {
                    box-shadow: inset 0 0 0 1px var(--primary-color);
                }
                @media (hover: hover) {
                    button.tile:hover {
                        background: var(--utility-lit);
                    }
                    .stepper:hover {
                        border-color: var(--secondary-text-color);
                    }
                }
                .chart {
                    flex: 1 1 auto;
                    min-height: ${chartHeight(CHART_ROWS[0])}px;
                }
                .chart.ahead {
                    min-height: ${chartHeight(PREDICTION_ROWS[0])}px;
                }
                .chart-heading {
                    flex: none;
                    display: flex;
                    justify-content: space-between;
                    gap: 8px;
                    height: ${CHART_HEADING}px;
                    font-size: 12px;
                    line-height: 14px;
                    white-space: nowrap;
                    color: var(--secondary-text-color);
                }
                .plot {
                    cursor: crosshair;
                    touch-action: pan-y;
                }
                .plot svg {
                    position: absolute;
                    inset: 0 ${PLOT_SIDE}px;
                    width: calc(100% - ${2 * PLOT_SIDE}px);
                    overflow: visible;
                    height: 100%;
                    display: block;
                }
                .plot line,
                .plot path {
                    vector-effect: non-scaling-stroke;
                }
                .grid {
                    stroke: var(--plot-grid);
                    stroke-width: 1;
                }
                .grid.zero {
                    stroke: var(--secondary-text-color);
                }
                .net {
                    stroke: var(--primary-text-color);
                    stroke-width: 1.5;
                }
                /* Without gaps, or the bars' smoothed edges would show as stripes. */
                .dense {
                    shape-rendering: crispEdges;
                }
                .midnight {
                    stroke: color-mix(in srgb, var(--secondary-text-color) 22%, transparent);
                    stroke-width: 1;
                    stroke-dasharray: 2 3;
                }
                .past {
                    opacity: 0.42;
                }
                .dim {
                    opacity: 0.3;
                }
                .guess {
                    opacity: 0.75;
                }
                .mixed .guess {
                    opacity: 0.6;
                }
                /* The known prices at the prediction's start, on a ground of their own up to a line. */
                .settled {
                    fill: var(--plot-grid);
                }
                .boundary {
                    stroke: var(--secondary-text-color);
                    stroke-width: 1.5;
                }
                .pointed,
                .lit {
                    fill: var(--primary-text-color);
                    opacity: 0.16;
                }
                .level {
                    stroke: var(--primary-color);
                    stroke-width: 2;
                }
                .predicted,
                .predicted-edge {
                    fill: none;
                    stroke: var(--utility-price-predicted-color, var(--primary-text-color));
                    stroke-width: 1.4;
                    stroke-dasharray: 4 2;
                }
                /* A ground of the card's own colour under the line, which shows it on a bar of any colour. */
                .predicted-edge {
                    stroke: var(--card-background-color, #fff);
                    stroke-width: 3;
                    stroke-dasharray: none;
                    opacity: 0.6;
                }
                .now-line {
                    stroke: var(--primary-text-color);
                    stroke-width: 1.5;
                }
                .frame > .tip {
                    top: 4px;
                }
                .dash {
                    width: 14px;
                    margin-inline-end: 5px;
                    border-top: 1.5px dashed var(--utility-price-predicted-color, var(--primary-text-color));
                }
            `,
        ];
    }
}

if (!customElements.get("utility-price-card")) {
    const registry = window as unknown as { customCards?: Record<string, unknown>[] };
    registry.customCards = registry.customCards ?? [];
    registry.customCards.push({
        type: "utility-price-card",
        name: translate(browserLanguage(), "common.price_name"),
        description: translate(browserLanguage(), "common.price_description"),
        documentationURL: "https://github.com/jesmak/utility_cost_tracker#utility-price-card",
        preview: true,
    });
    customElements.define("utility-price-card", UtilityPriceCard);
}

declare global {
    interface HTMLElementTagNameMap {
        "utility-price-card": UtilityPriceCard;
    }
}
