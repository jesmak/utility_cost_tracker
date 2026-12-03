/**
 * A dashboard card for one site's prices: the current price and its split, the known prices as bars, what was predicted
 * of them, and the prediction further ahead. Every part is switched on or off in the editor.
 */
import { LitElement, css, html, nothing, svg } from "lit";
import type { CSSResultGroup, PropertyValues, SVGTemplateResult, TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { DEFAULT_SCROLL_INDICATOR, DOMAIN, ICONS } from "./const";
import { ScrollFade, fadeStyles, scrollIndicator, validScrollIndicator } from "./fade";
import type { HomeAssistant } from "./hass";
import { gridMinRows, heightCardSize, heightStyle, validHeight } from "./height";
import { browserLanguage, translate } from "./localize/localize";
import { hourOf, periodStart, shift } from "./periods";
import { plotStyles, scaleRoom } from "./plot";
import "./price-editor";
import {
    PREDICTION_STARTS,
    predictionStart,
    COLOR_BY,
    DEFAULT_HOURS_PAST,
    SCOPES,
    showsCharts,
    showsPart,
    showsSplit,
    splitsBars,
} from "./price-types";
import type { Scope, UtilityPriceCardConfig } from "./price-types";
import {
    predictedSlots,
    underWay,
    DAY_MS,
    HOUR_MS,
    changingOnly,
    hasBoth,
    matched,
    meanMiss,
    meanPrice,
    priceDigits,
    range,
    readPrices,
    shade,
    slotAt,
    sortedThresholds,
    thresholdColor,
    tiles,
    within,
} from "./prices";
import type { Part, Prediction, PriceRows, Prices, Slot } from "./prices";
import { ROW_PX, drawnScale, fillLimit, filledHeight, filledStyle, spareRoom, validRowStep } from "./rows";
import { decimals, niceUp } from "./scale";
import type { Site } from "./types";

/** How often the prices are asked for again. A new day's come once a day. */
const READ_MS = 5 * 60_000;
/** How often the line of now moves. */
const TICK_MS = 60_000;

const PADDING = 16;
const GAP = 12;
/** The gap between the parts of a card held to a height. */
const HELD_GAP = 8;
// Each part's height, which the texts kept to one line make the same at every width.
const HEADER_HEIGHT = 24;
const TOGGLE_HEIGHT = 28;
const CURRENT_HEIGHT = 40;
const SPLIT_HEIGHT = 18;
const AXIS_HEIGHT = 18;
const UNIT_HEIGHT = 14;
const KNOWN_HEIGHT = 150;
const KNOWN_LEAST = 40;
const AHEAD_HEIGHT = 90;
const AHEAD_LEAST = 36;
const LABEL_HEIGHT = 18;
const TILES_HEIGHT = 60;
const LEGEND_HEIGHT = 20;
/** The fewest bars drawn without a gap between them, as there is no room for one. */
const DENSE_FROM = 150;

type ChartName = "known" | "ahead";

export class UtilityPriceCard extends LitElement {
    @property({ attribute: false }) public hass?: HomeAssistant;
    @property({ attribute: false }) public layout?: string;
    @state() private config?: UtilityPriceCardConfig;
    @state() private site?: Site;
    @state() private rows?: PriceRows;
    /** A text key of what went wrong reading the site. */
    @state() private failed?: string;
    @state() private now = Date.now();
    /** The bar a popup is open on, by its chart and its start. */
    @state() private pointed?: { chart: ChartName; start: number };
    /** What the toggle is set to, until the page is loaded again. */
    @state() private picked?: Scope;
    @state() private filled = 0;
    /** Held to a height that leaves a row or more over the parts, which then stay at the top. */
    @state() private topped = false;

    private timer?: number;
    private frame?: number;
    private asked = 0;
    /** Counts the reads started, so an answer that a later read has overtaken is dropped. */
    private reads = 0;
    private readonly resizes = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(() => this.measureSoon());
    private readonly outside = (event: Event) => {
        if (this.pointed && !event.composedPath().some((target) => (target as HTMLElement).classList?.contains("plot"))) {
            this.pointed = undefined;
        }
    };

    constructor() {
        super();
        new ScrollFade(
            this,
            () => (this.held() ? [...this.renderRoot.querySelectorAll<HTMLElement>(".legend")] : []),
            () => scrollIndicator(this.config ?? {}, DEFAULT_SCROLL_INDICATOR),
        );
    }

    public static getConfigElement(): HTMLElement {
        return document.createElement("utility-price-card-editor");
    }

    /** The first site there is, so the card picker's preview shows prices. */
    public static async getStubConfig(hass?: HomeAssistant): Promise<Record<string, unknown>> {
        try {
            const entries = await hass?.callWS?.<{ entry_id: string }[]>({ type: "config_entries/get", domain: DOMAIN });
            return entries?.length ? { site: entries[0].entry_id } : {};
        } catch {
            return {};
        }
    }

    public setConfig(config: UtilityPriceCardConfig): void {
        const fail = (key: string) => new Error(translate(browserLanguage(), `common.${key}`));
        if (!config) {
            throw fail("invalid_configuration");
        }
        if (!validHeight(config)) {
            throw fail("invalid_height");
        }
        if (!validRowStep(config)) {
            throw fail("invalid_row_step");
        }
        if (!validScrollIndicator(config)) {
            throw fail("invalid_scroll_indicator");
        }
        if ([config.hours_past, config.hours_future].some((hours) => hours != null && !(Number.isFinite(hours) && hours >= 0))) {
            throw fail("invalid_hours");
        }
        if (config.prediction_days != null && !(Number.isInteger(config.prediction_days) && config.prediction_days > 0)) {
            throw fail("invalid_prediction_days");
        }
        if (config.prediction_start != null && !PREDICTION_STARTS.includes(config.prediction_start)) {
            throw fail("invalid_prediction_start");
        }
        if (config.color_by != null && !COLOR_BY.includes(config.color_by)) {
            throw fail("invalid_color_by");
        }
        if (config.scope != null && !SCOPES.includes(config.scope)) {
            throw fail("invalid_scope");
        }
        if (config.thresholds != null && !Array.isArray(config.thresholds)) {
            throw fail("invalid_thresholds");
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
        this.config = config;
    }

    /** In units of 50 px, for a masonry view. */
    public getCardSize(): number {
        return heightCardSize(this.config ?? {}, Math.ceil(this.minimumHeight() / 50), this.minimumHeight());
    }

    /** The bars and the tiles need about a phone's section, so the card takes a whole section. */
    public getGridOptions(): Record<string, unknown> {
        return { columns: 12, min_columns: 12, rows: "auto", min_rows: gridMinRows(this.minimumHeight()) };
    }

    public connectedCallback(): void {
        super.connectedCallback();
        this.timer = window.setInterval(() => {
            this.now = Date.now();
            // After a failure every minute, as a restart is soon over.
            if (this.failed || this.now - this.asked >= READ_MS) {
                void this.read();
            }
        }, TICK_MS);
        window.addEventListener("pointerdown", this.outside);
        // Back on the page, what was read may be old. The first time, the first update reads.
        if (this.hasUpdated) {
            this.now = Date.now();
            void this.read();
        }
    }

    public disconnectedCallback(): void {
        super.disconnectedCallback();
        window.clearInterval(this.timer);
        window.removeEventListener("pointerdown", this.outside);
        this.resizes?.disconnect();
        cancelAnimationFrame(this.frame ?? 0);
        this.pointed = undefined;
    }

    /** Home Assistant hands over a new `hass` on every state change, none of which the card reads. */
    protected shouldUpdate(changed: PropertyValues): boolean {
        if (changed.size > 1 || !changed.has("hass")) {
            return true;
        }
        const before = changed.get("hass") as HomeAssistant | undefined;
        return !before || this.language(before) !== this.language() || before.config?.time_zone !== this.hass?.config?.time_zone;
    }

    protected willUpdate(changed: PropertyValues): void {
        const before = changed.get("config") as UtilityPriceCardConfig | undefined;
        if ((changed.has("config") && before?.site !== this.config?.site) || (changed.has("hass") && !changed.get("hass"))) {
            void this.read();
        }
    }

    protected render(): TemplateResult | typeof nothing {
        if (!this.hass || !this.config) {
            return nothing;
        }
        const prices = this.site && this.rows ? readPrices(this.site, this.rows, this.config.colors) : undefined;
        const message = !this.config.site ? "no_site" : !prices ? (this.failed ?? "") : prices.known.length ? undefined : "no_prices";
        if (message !== undefined) {
            return html`<ha-card class=${this.cardClass()} style=${this.cardStyle()}
                ><div class="content"><div class="part message">${message ? this.text(`common.${message}`) : nothing}</div></div></ha-card
            >`;
        }
        return this.card(this.site!, prices!);
    }

    private card(site: Site, everything: Prices): TemplateResult {
        const config = this.config!;
        // Without both kinds of elements there is nothing to choose between.
        const both = hasBoth(everything);
        const toggled = both && showsPart(config, "show_toggle");
        const scope = (toggled ? this.picked : undefined) ?? config.scope ?? "all";
        const prices = both && scope === "changing" ? changingOnly(everything) : everything;
        const digits = priceDigits([...everything.known, ...everything.ahead]);
        const price = (value: number) => this.number(value, digits);
        const current = slotAt(prices.known, this.now);
        const { from, to } = range(
            prices.known,
            this.now,
            config.hours_past ?? DEFAULT_HOURS_PAST,
            config.hours_future ?? undefined,
            this.zone(),
        );
        const shown = within(prices.known, from, to);
        const knownEnd = prices.known.at(-1)!.end;
        const ended = knownEnd <= this.now;
        const charted = showsPart(config, "show_chart") && (!ended || shown.length > 0);
        // The prediction's chart has the known prices left from its start on, or what was predicted of them.
        const start = predictionStart(config);
        const begin = start === "now" ? underWay(prices.known, this.now, this.zone()) : start === "chart_end" ? to : knownEnd;
        const knownToo = start !== "now" || (config.show_known_prices ?? true);
        const left = ended ? [] : knownToo ? within(prices.known, begin, Infinity) : predictedSlots(prices, begin);
        const all = [...left, ...prices.ahead];
        const aheadFrom = left.length && knownToo ? begin : all[0]?.start;
        const ahead = showsPart(config, "show_prediction") ? this.limited(all, aheadFrom) : [];
        const known = knownToo ? ahead.filter((slot) => left.includes(slot)) : [];
        const boundary = known.at(-1)?.end;
        const match = showsPart(config, "show_match");
        const predictions = match ? matched(prices, from, to) : [];
        const further = match && boundary !== undefined ? matched(prices, aheadFrom, boundary) : [];
        const miss = predictions.length || further.length ? meanMiss(prices, from, Math.max(to, boundary ?? to)) : undefined;
        const facts = showsPart(config, "show_tiles") ? tiles(prices.known, this.now) : undefined;
        const room = [
            ...(charted ? this.scale(prices, shown, predictions).numbers : []),
            ...(ahead.length ? this.scale(prices, ahead, further).numbers : []),
        ];
        const name = config.title || site.name;
        return html`
            <ha-card class=${this.cardClass()} style=${this.cardStyle()}>
                <div class="content">
                    <div class="part header">
                        <ha-icon .icon=${ICONS[site.utility ?? ""] ?? ICONS.other}></ha-icon>
                        <span class="name" title=${name}>${name}</span>
                        ${current ? html`<span class="when">${this.slotLabel(current, false)}</span>` : nothing}
                    </div>
                    ${
                        toggled
                            ? html`<div class="part toggle" role="group">
                                  ${SCOPES.map(
                                      (value) =>
                                          html`<button
                                              type="button"
                                              class=${value === scope ? "on" : ""}
                                              aria-pressed=${value === scope}
                                              @click=${() => {
                                                  this.picked = value;
                                                  this.pointed = undefined;
                                              }}
                                          >
                                              ${
                                                  value === "all"
                                                      ? this.text("card.total")
                                                      : everything.parts
                                                            .filter((part) => part.moves)
                                                            .map((part) => part.name)
                                                            .join(", ")
                                              }
                                          </button>`,
                                  )}
                              </div>`
                            : nothing
                    }
                    ${
                        showsPart(config, "show_current") || (showsSplit(config) && prices.parts.length > 1)
                            ? html`<div class="part now">
                                  ${
                                      showsPart(config, "show_current")
                                          ? html`<div class="current">
                                                <span style=${current && this.tinted() ? `color: ${this.threshold(current)}` : nothing}
                                                    >${current ? price(current.total) : "–"}</span
                                                >
                                                <small>${site.price_unit}</small>
                                            </div>`
                                          : nothing
                                  }
                                  ${
                                      showsSplit(config) && prices.parts.length > 1
                                          ? html`<div class="split">
                                                ${prices.parts.map(
                                                    (part, index) =>
                                                        html`${index ? " · " : ""}${part.name}
                                                            <b>${current ? price(current.prices[part.id] ?? 0) : "–"}</b>`,
                                                )}
                                            </div>`
                                          : nothing
                                  }
                              </div>`
                            : nothing
                    }
                    ${charted ? this.chart("known", site, prices, shown, predictions, from, to, digits, room) : nothing}
                    ${
                        ended
                            ? html`<div class="part ended">
                                  ${this.text("card.prices_ended").replace("{time}", this.format(knownEnd, { day: "numeric", month: "numeric", hour: "numeric", minute: "2-digit" }))}
                              </div>`
                            : nothing
                    }
                    ${
                        miss === undefined
                            ? nothing
                            : html`<div class="part line">
                                  <span title=${this.text("card.miss")}>${this.text("card.miss")}</span
                                  ><b>${price(miss)} ${site.price_unit}</b>
                              </div>`
                    }
                    ${
                        facts
                            ? html`<div class="part tiles">
                                  ${this.tile("card.cheapest", price(facts.cheapest.total), [facts.cheapest], facts.cheapest)}
                                  ${this.tile("card.mean", price(facts.average), facts.left)}
                                  ${this.tile("card.dearest", price(facts.dearest.total), [facts.dearest], facts.dearest)}
                              </div>`
                            : nothing
                    }
                    ${ahead.length ? this.chart("ahead", site, prices, ahead, further, aheadFrom, ahead.at(-1)!.end, digits, room, boundary) : nothing}
                    ${
                        showsPart(config, "show_price_legend") && (charted || ahead.length)
                            ? this.legend(site, prices, (charted && predictions.length > 0) || further.length > 0, price)
                            : nothing
                    }
                </div>
            </ha-card>
        `;
    }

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

    /** A figure of some slots, tinted by the threshold their mean reaches. A `slot` says when it is. */
    private tile(label: string, value: string, slots: Slot[], slot?: Slot): TemplateResult {
        const tinted = this.tinted();
        const color = thresholdColor(
            sortedThresholds(this.config?.thresholds),
            meanPrice(slots, (one) => this.judgedPrice(one)),
        );
        const when = slot ? this.slotStart(slot) : "";
        return html`<div class="tile ${tinted ? "tinted" : ""}" style=${tinted ? `--tint: ${color}` : nothing}>
            <span title=${this.text(label)}>${this.text(label)}</span><b>${value} <small>${this.site!.price_unit}</small></b
            ><span title=${when}>${when}</span>
        </div>`;
    }

    /** A chart's scale of round steps, and its numbers as they are written. */
    private scale(prices: Prices, slots: Slot[], predictions: Prediction[]) {
        const high = (slot: Slot) => Math.max(slot.total, this.stack(prices, slot).up);
        const low = (slot: Slot) => Math.min(slot.total, -this.stack(prices, slot).down);
        const top = Math.max(0, ...slots.map(high), ...predictions.map((prediction) => prediction.total));
        const bottom = Math.max(0, ...slots.map((slot) => -low(slot)), ...predictions.map((prediction) => -prediction.total));
        // The scale ends under zero where the prices do, as a whole step for a dip would take its room from the rest.
        const step = niceUp((top + bottom) / 3);
        const above = step ? Math.ceil(top / step - 1e-9) : 0;
        const below = step ? Math.floor(bottom / step + 1e-9) : 0;
        const ticks = Array.from({ length: above + below + 1 }, (_, index) => above - index);
        const numbers = ticks.map((tick) => this.number(tick * step, 0, decimals(step)));
        return { step, above, bottom, ticks, numbers };
    }

    private chart(
        name: ChartName,
        site: Site,
        prices: Prices,
        slots: Slot[],
        predictions: Prediction[],
        from: number,
        to: number,
        digits: number,
        /** Both charts' numbers, so the two start at the same place. */
        room: string[],
        /** Where the known prices at the prediction's start end. */
        boundary?: number,
    ): TemplateResult {
        const { step, above, bottom, ticks, numbers } = this.scale(prices, slots, predictions);
        const span = above * step + bottom || 1;
        const place = (value: number) => ((above * step - value) / span) * 100;
        const edge = (tick: number) => place(tick * step) < 0.01 || place(tick * step) > 99.99;
        const across = (at: number) => ((at - from) / (to - from)) * 1000;
        const gap = slots.length < DENSE_FROM ? 0.16 : 0;
        const pointed = this.pointed?.chart === name ? slots.find((slot) => slot.start === this.pointed!.start) : undefined;
        // Without a prediction, the known prices are all the prediction's chart has.
        const mixed = boundary !== undefined && boundary < to;
        const guesses = name === "ahead" && (boundary === undefined || mixed);
        const label = this.text(guesses ? "card.prediction_chart" : "card.price_chart");
        return html`<div class="part chart ${name} ${mixed ? "mixed" : ""}">
            ${
                name === "ahead"
                    ? html`<div class="line">
                          <span>${guesses ? this.text("card.prediction") : nothing}</span
                          ><span>${this.day(from)} – ${this.day(to - 1)}</span>
                      </div>`
                    : nothing
            }
            <div class="frame">
                <div class="scale" data-room=${scaleRoom(room)} aria-hidden="true">
                    <span class="unit">${site.price_unit}</span>
                    <div class="numbers">
                        ${step ? ticks.map((tick, index) => html`<span class="${ticks.length > 3 && tick % 2 ? "minor" : ""}" style="top: ${place(tick * step)}%">${numbers[index]}</span>`) : nothing}
                    </div>
                </div>
                <div
                    class="plot"
                    role="img"
                    aria-label=${label}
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
                        ${mixed ? svg`<rect class="settled" x="0" y="0" width=${across(boundary!)} height="100" />` : nothing}
                        ${ticks
                            .filter((tick) => !edge(tick))
                            .map((tick) => {
                                const y = place(tick * step);
                                return svg`<line class="grid ${tick === 0 ? "zero" : ""}" x1="0" x2="1000" y1=${y} y2=${y} />`;
                            })}
                        ${this.midnights(from, to).map(
                            (at) => svg`<line class="midnight" x1=${across(at)} x2=${across(at)} y1="0" y2="100" />`,
                        )}
                        ${slots.map((slot) => {
                            const start = across(Math.max(slot.start, from));
                            const width = (across(Math.min(slot.end, to)) - start) * (1 - gap);
                            const past = name === "known" && slot.end <= this.now;
                            const guess = name === "ahead" && slot.start >= (boundary ?? from);
                            return svg`<g class="${past ? "past" : ""} ${guess ? "guess" : ""} ${gap ? "" : "dense"}">${this.bar(prices, slot, start, width, place)}</g>`;
                        })}
                        ${
                            pointed
                                ? svg`<rect class="pointed" x=${across(Math.max(pointed.start, from))} y="0" height="100"
                                      width=${across(Math.min(pointed.end, to)) - across(Math.max(pointed.start, from))} />`
                                : nothing
                        }
                        ${this.predictedLine(predictions, across, place)}
                        ${mixed ? svg`<line class="boundary" x1=${across(boundary!)} x2=${across(boundary!)} y1="0" y2="100" />` : nothing}
                        ${
                            this.now >= from && this.now < to
                                ? svg`<line class="now-line" x1=${across(this.now)} x2=${across(this.now)} y1="0" y2="100" />`
                                : nothing
                        }
                    </svg>
                    ${pointed ? this.tip(name === "ahead" && pointed.start >= (boundary ?? from) ? "ahead" : "known", prices, pointed, predictions, from, digits, across((pointed.start + pointed.end) / 2) / 1000) : nothing}
                </div>
            </div>
            <div class="axis-row" aria-hidden="true">
                <div class="room" data-room=${scaleRoom(room)}></div>
                <div class="axis">
                    ${this.axis(from, to).map((tick) => html`<span style="left: ${across(tick.at) / 10}%">${tick.label}</span>`)}
                </div>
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

    private tip(
        name: ChartName,
        prices: Prices,
        slot: Slot,
        predictions: Prediction[],
        from: number,
        digits: number,
        across: number,
    ): TemplateResult {
        const price = (value: number) => this.number(value, digits);
        const predicted = slotAt(predictions, Math.max(slot.start, from));
        const difference = predicted ? slot.total - predicted.total : 0;
        // On the bar's far side from the nearer edge, so it is never cut by the card.
        const side = across < 0.5 ? `left: ${across * 100 + 2}%` : `right: ${(1 - across) * 100 + 2}%`;
        const total = this.text(name === "ahead" ? "card.prediction" : "card.total");
        return html`<div class="tip" style=${side} aria-hidden="true">
            <b>${this.slotLabel(slot, true)}</b>
            <span><span>${total}</span><b>${price(slot.total)}</b></span>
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

    private legend(site: Site, prices: Prices, predicted: boolean, price: (value: number) => string): TemplateResult | typeof nothing {
        const entries: { color: string; name: string }[] = [];
        if (this.config?.color_by === "thresholds") {
            const sorted = sortedThresholds(this.config.thresholds);
            if (sorted.length > 1) {
                // A limit that is a whole number is written as one, and the unit is said once.
                const limit = (value: number) => (Number.isInteger(value) ? this.number(value, 0) : price(value));
                sorted.forEach((threshold, index) => {
                    const next = sorted[index + 1]?.value;
                    const name =
                        index === 0
                            ? this.text("card.below").replace("{value}", limit(next!))
                            : next === undefined
                              ? this.text("card.above").replace("{value}", `${limit(threshold.value)} ${site.price_unit}`)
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
        return html`<div class="part legend">
            ${entries.map((entry) => html`<span><i class="dot" style="background: ${entry.color}"></i>${entry.name}</span>`)}
            ${predicted ? html`<span><i class="dash"></i>${this.text("card.predicted")}</span>` : nothing}
        </div>`;
    }

    /** Follows a mouse over the bars, and a finger from its touch on. */
    private point(event: PointerEvent, chart: ChartName, slots: Slot[], from: number, to: number): void {
        const plot = (event.currentTarget as HTMLElement).getBoundingClientRect();
        const at = from + ((event.clientX - plot.left) / plot.width) * (to - from);
        const slot = slotAt(slots, at);
        this.pointed = slot && { chart, start: slot.start };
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

    /** A slot's times, its day alone when it lasts one. */
    private slotLabel(slot: Slot, day: boolean): string {
        if (slot.end - slot.start >= DAY_MS - HOUR_MS) {
            return this.day(slot.start);
        }
        const times = `${this.time(slot.start)}–${this.time(slot.end)}`;
        return day ? `${this.day(slot.start)} ${times}` : times;
    }

    /** When a slot starts, with its day unless it is today. */
    private slotStart(slot: Slot): string {
        if (slot.end - slot.start >= DAY_MS - HOUR_MS) {
            return this.day(slot.start);
        }
        const time = this.time(slot.start);
        const today = periodStart("day", slot.start, this.zone()) === periodStart("day", this.now, this.zone());
        return today ? time : `${this.format(slot.start, { weekday: "short" })} ${time}`;
    }

    private day(at: number): string {
        return this.format(at, { weekday: "short", day: "numeric", month: "numeric" });
    }

    /** A time of day. A 12-hour clock's hour has no leading zero. */
    private time(at: number): string {
        const twelve = new Intl.DateTimeFormat(this.language(), { hour: "numeric" }).resolvedOptions().hour12;
        return this.format(at, { hour: twelve ? "numeric" : "2-digit", minute: "2-digit" });
    }

    private format(at: number, options: Intl.DateTimeFormatOptions): string {
        return new Intl.DateTimeFormat(this.language(), { ...options, timeZone: this.zone() }).format(at);
    }

    private number(value: number, digits: number, most = digits): string {
        return new Intl.NumberFormat(this.language(), { minimumFractionDigits: digits, maximumFractionDigits: most }).format(value);
    }

    /** Home Assistant's own zone, which the prices are read in. */
    private zone(): string | undefined {
        return this.hass?.config?.time_zone;
    }

    private language(hass = this.hass): string {
        return hass?.locale?.language ?? hass?.language ?? browserLanguage();
    }

    private text(key: string): string {
        return translate(this.language(), key);
    }

    private async read(): Promise<void> {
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
            // What was read earlier stays in view over a passing failure, such as a restart.
            this.failed = (error as { code?: string })?.code === "not_found" ? "not_found" : "unavailable";
        }
    }

    /** The height the parts need, from the settings alone. The charts count for the least they are held to. */
    private minimumHeight(): number {
        const config = this.config;
        const current = (showsPart(config, "show_current") ? CURRENT_HEIGHT : 0) + (showsSplit(config) ? SPLIT_HEIGHT : 0);
        const parts = [HEADER_HEIGHT];
        if (showsPart(config, "show_chart")) parts.push(UNIT_HEIGHT + KNOWN_LEAST + AXIS_HEIGHT);
        if (showsPart(config, "show_toggle")) parts.push(TOGGLE_HEIGHT);
        if (current) parts.push(current);
        if (showsPart(config, "show_match")) parts.push(LABEL_HEIGHT);
        if (showsPart(config, "show_tiles")) parts.push(TILES_HEIGHT);
        if (showsPart(config, "show_prediction")) parts.push(LABEL_HEIGHT + UNIT_HEIGHT + AHEAD_LEAST + AXIS_HEIGHT);
        if (showsPart(config, "show_price_legend") && showsCharts(config)) parts.push(LEGEND_HEIGHT);
        return 2 * PADDING + parts.reduce((sum, part) => sum + part, 0) + HELD_GAP * (parts.length - 1);
    }

    /** Whether the card's height is set from outside: a fixed height, a limit, or rows set in the layout tab. */
    private held(): boolean {
        return heightStyle(this.config ?? {}, this.layout, this.minimumHeight()) !== "";
    }

    protected updated(): void {
        const card = this.renderRoot.querySelector("ha-card");
        if (card && this.isConnected) {
            this.resizes?.observe(card);
            this.measureSoon();
        }
    }

    private measureSoon(): void {
        cancelAnimationFrame(this.frame ?? 0);
        this.frame = requestAnimationFrame(() => this.fillRows());
    }

    /**
     * In a sections view whose rows are left automatic, the card takes the whole rows its content needs, or the half rows
     * with `row_step: half`, so the cards under it stay on the rows. The charts take the room left over.
     */
    private fillRows(): void {
        const card = this.renderRoot.querySelector<HTMLElement>("ha-card");
        const content = card?.querySelector<HTMLElement>(":scope > .content");
        if (!card || !content || !card.clientWidth) {
            return;
        }
        // Drawn sizes are unscaled, as the padding and border added to them are the layout's. The charts count for their
        // own heights, as they take the spare room and give way when held.
        const scale = drawnScale(card);
        const parts = [...content.children] as HTMLElement[];
        const style = getComputedStyle(card);
        const heights = parts.map((part) =>
            part.classList.contains("chart")
                ? UNIT_HEIGHT + AXIS_HEIGHT + (part.classList.contains("ahead") ? LABEL_HEIGHT + AHEAD_HEIGHT : KNOWN_HEIGHT)
                : part.classList.contains("legend")
                  ? part.scrollHeight
                  : part.getBoundingClientRect().height / scale,
        );
        const needed =
            heights.reduce((sum, height) => sum + height, 0) +
            (this.held() ? HELD_GAP : GAP) * (parts.length - 1) +
            2 * PADDING +
            px(style.borderTopWidth) +
            px(style.borderBottomWidth);
        const limit = fillLimit(this.config ?? {}, this.layout, this.minimumHeight());
        if (!limit) {
            this.filled = 0;
            this.topped = spareRoom(card.getBoundingClientRect().height / scale, needed) >= ROW_PX;
            return;
        }
        this.topped = false;
        this.filled = filledHeight(needed, this.config ?? {}, limit);
    }

    private cardClass(): string {
        return [this.topped ? "topped" : "", this.held() ? "held" : ""].filter(Boolean).join(" ");
    }

    private cardStyle(): string {
        return filledStyle(this.config ?? {}, this.layout, this.minimumHeight(), this.filled);
    }

    public static get styles(): CSSResultGroup {
        return [
            fadeStyles,
            plotStyles,
            css`
                ha-card {
                    /* A popup may reach over the card's edge, so nothing is cut. */
                    transition: none;
                    display: flex;
                    flex-direction: column;
                    box-sizing: border-box;
                }
                .content {
                    flex: 1 0 auto;
                    display: flex;
                    flex-direction: column;
                    gap: ${GAP}px;
                    padding: ${PADDING}px;
                    box-sizing: border-box;
                }
                /* Held lower than its parts, the card draws its charts lower, and scrolls its legend. */
                .held .content {
                    gap: ${HELD_GAP}px;
                    flex: 1 1 auto;
                    min-height: 0;
                }
                .part {
                    flex: none;
                }
                /* A chart takes the spare room. Without one it is spread between the parts. */
                ha-card:not(.topped) .content:not(:has(.chart)) {
                    justify-content: space-between;
                }
                .header {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    height: ${HEADER_HEIGHT}px;
                    --mdc-icon-size: 22px;
                    color: var(--state-icon-color, var(--secondary-text-color));
                }
                .name {
                    flex: 1;
                    min-width: 0;
                    font-size: 16px;
                    font-weight: 500;
                    color: var(--primary-text-color);
                }
                .name,
                .split,
                .line span,
                .tile span {
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                .when {
                    flex: none;
                    font-size: 12px;
                    color: var(--secondary-text-color);
                }
                b {
                    font-weight: 500;
                    color: var(--primary-text-color);
                }
                .toggle {
                    display: flex;
                    height: ${TOGGLE_HEIGHT}px;
                    box-sizing: border-box;
                    border: 1px solid var(--divider-color);
                    border-radius: 14px;
                    overflow: hidden;
                }
                .toggle button {
                    flex: 1 1 0;
                    min-width: 0;
                    padding: 0 8px;
                    border: 0;
                    background: none;
                    font: inherit;
                    font-size: 12px;
                    cursor: pointer;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    color: var(--secondary-text-color);
                }
                .toggle button.on {
                    color: var(--primary-color);
                    font-weight: 500;
                    background: color-mix(in srgb, var(--primary-text-color) 6%, transparent);
                }
                .toggle button:focus-visible {
                    outline: 2px solid var(--primary-color);
                    outline-offset: -2px;
                }
                .current {
                    height: ${CURRENT_HEIGHT}px;
                    line-height: ${CURRENT_HEIGHT}px;
                    font-size: 32px;
                    font-weight: 500;
                    white-space: nowrap;
                    font-variant-numeric: tabular-nums;
                }
                .current small {
                    font-size: 14px;
                    color: var(--secondary-text-color);
                }
                .split {
                    height: ${SPLIT_HEIGHT}px;
                    line-height: ${SPLIT_HEIGHT}px;
                    font-size: 12px;
                    color: var(--secondary-text-color);
                }
                .line {
                    flex: none;
                    display: flex;
                    justify-content: space-between;
                    gap: 8px;
                    height: ${LABEL_HEIGHT}px;
                    line-height: ${LABEL_HEIGHT}px;
                    font-size: 12px;
                    color: var(--secondary-text-color);
                }
                .line b {
                    flex: none;
                }
                .tiles {
                    display: grid;
                    grid-template-columns: repeat(3, minmax(0, 1fr));
                    gap: 8px;
                }
                .tile {
                    height: ${TILES_HEIGHT}px;
                    box-sizing: border-box;
                    padding: 5px 8px;
                    border-radius: 4px;
                    border: 1px solid var(--plot-border);
                    background: var(--plot-ground);
                    display: flex;
                    flex-direction: column;
                    font-size: 11px;
                    line-height: 15px;
                    color: var(--secondary-text-color);
                }
                .tile.tinted {
                    border-color: color-mix(in srgb, var(--tint) 45%, transparent);
                    background: color-mix(in srgb, var(--tint) 16%, transparent);
                }
                .tile small {
                    font-size: 10px;
                    font-weight: 400;
                    color: var(--secondary-text-color);
                }
                /* The unit wraps out of view when it doesn't fit beside its number. */
                .tile b {
                    display: flex;
                    flex-wrap: wrap;
                    align-items: baseline;
                    column-gap: 3px;
                    flex: none;
                    height: 18px;
                    overflow: hidden;
                    white-space: nowrap;
                    font-size: 14px;
                    line-height: 18px;
                    font-variant-numeric: tabular-nums;
                }
                .chart {
                    display: flex;
                    flex-direction: column;
                    flex: 5 1 ${UNIT_HEIGHT + KNOWN_HEIGHT + AXIS_HEIGHT}px;
                    min-height: ${UNIT_HEIGHT + KNOWN_LEAST + AXIS_HEIGHT}px;
                }
                .chart.ahead {
                    flex: 3 1 ${LABEL_HEIGHT + UNIT_HEIGHT + AHEAD_HEIGHT + AXIS_HEIGHT}px;
                    min-height: ${LABEL_HEIGHT + UNIT_HEIGHT + AHEAD_LEAST + AXIS_HEIGHT}px;
                }
                .frame {
                    flex: 1 1 0;
                    min-height: 0;
                    display: flex;
                    padding-top: ${UNIT_HEIGHT}px;
                }
                /* A low chart has no room for every step's number. */
                .numbers {
                    position: absolute;
                    inset: 0;
                    container-type: size;
                }
                @container (max-height: 56px) {
                    .numbers .minor {
                        display: none;
                    }
                }
                .numbers span {
                    position: absolute;
                    left: 0;
                    transform: translateY(-50%);
                }
                .scale .unit {
                    position: absolute;
                    top: -14px;
                    left: 100%;
                    right: auto;
                    transform: none;
                }
                .plot {
                    position: relative;
                    flex: 1 1 0;
                    min-width: 0;
                    box-sizing: border-box;
                    border: 1px solid var(--plot-border);
                    border-radius: var(--plot-radius);
                    background: var(--plot-ground);
                    cursor: crosshair;
                    touch-action: pan-y;
                }
                .plot svg {
                    position: absolute;
                    inset: 0;
                    width: 100%;
                    height: 100%;
                    display: block;
                    /* The plot's own edge is outside it. */
                    border-radius: calc(var(--plot-radius) - 1px);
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
                    stroke: var(--plot-border);
                    stroke-width: 1;
                    stroke-dasharray: 2 3;
                }
                .past {
                    opacity: 0.42;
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
                .pointed {
                    fill: var(--primary-text-color);
                    opacity: 0.16;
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
                .ended {
                    color: var(--secondary-text-color);
                }
                .now-line {
                    stroke: var(--primary-text-color);
                    stroke-width: 1.5;
                }
                .axis {
                    flex: none;
                    position: relative;
                    font-variant-numeric: tabular-nums;
                    box-sizing: border-box;
                    height: ${AXIS_HEIGHT}px;
                    padding-top: 4px;
                    font-size: 10.5px;
                    line-height: 14px;
                    color: var(--secondary-text-color);
                }
                .axis span {
                    position: absolute;
                    transform: translateX(-50%);
                    white-space: nowrap;
                }
                .tip {
                    position: absolute;
                    top: 4px;
                    z-index: 1;
                    display: flex;
                    flex-direction: column;
                    gap: 2px;
                    min-width: 130px;
                    max-width: 60%;
                    padding: 6px 8px;
                    border-radius: 8px;
                    background: var(--card-background-color, var(--ha-card-background));
                    border: 1px solid var(--divider-color);
                    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
                    font-size: 11px;
                    line-height: 15px;
                    pointer-events: none;
                    white-space: nowrap;
                }
                .tip > span {
                    display: flex;
                    justify-content: space-between;
                    gap: 12px;
                    color: var(--secondary-text-color);
                }
                .tip > span > :first-child {
                    display: flex;
                    min-width: 0;
                    white-space: normal;
                }
                .tip > span > :last-child {
                    flex: none;
                }
                .tip .rule {
                    margin-top: 2px;
                    padding-top: 3px;
                    border-top: 1px solid var(--divider-color);
                }
                .tip .dot {
                    flex: none;
                    margin: 4px 5px 0 0;
                    width: 7px;
                    height: 7px;
                    border-radius: 2px;
                }
                .legend {
                    display: flex;
                    flex-wrap: wrap;
                    column-gap: 14px;
                    font-size: 12px;
                    line-height: ${LEGEND_HEIGHT}px;
                    color: var(--secondary-text-color);
                }
                .held .legend {
                    flex: 0 1 auto;
                    min-height: ${LEGEND_HEIGHT}px;
                    overflow-y: auto;
                    scrollbar-width: thin;
                    scrollbar-gutter: stable;
                }
                .legend .dot {
                    display: inline-block;
                    width: 10px;
                    height: 10px;
                    border-radius: 3px;
                    margin-right: 6px;
                }
                .dash {
                    display: inline-block;
                    width: 14px;
                    margin-right: 6px;
                    vertical-align: middle;
                    border-top: 1.5px dashed var(--utility-price-predicted-color, var(--primary-text-color));
                }
            `,
        ];
    }
}

const px = (value: string) => Number.parseFloat(value) || 0;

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
