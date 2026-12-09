/**
 * A dashboard card for one site of the Utility cost tracker integration: what a period has cost, the bill in its
 * elements and items, a chart of the period in parts, each part's share, and an estimate for the whole period.
 *
 * Every part is switched on or off in the editor, so the same card is a whole bill with a chart or two rows with a
 * share bar. The current period comes from the integration's own command, earlier ones and the chart from the
 * long-term statistics the integration writes.
 */
import { LitElement, css, html, nothing } from "lit";
import type { CSSResultGroup, PropertyValues, TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { CARD_VERSION, DEFAULT_SCROLL_INDICATOR, DOMAIN, ICONS, RATE_DAYS, REFRESH_MS } from "./const";
import { REMOVED, add, averagePrice, defaultPositive, emptyLedger, listed, sells, shown } from "./cost";
import type { Options, Segment, Shown } from "./cost";
import { StatisticsCache, loadView } from "./data";
import type { Column, View } from "./data";
import "./editor";
import { ScrollFade, fadeStyles, scrollIndicator, validScrollIndicator } from "./fade";
import type { HomeAssistant } from "./hass";
import { gridMinRows, heightCardSize, heightMode, heightStyle, validHeight } from "./height";
import type { HeightConfig } from "./height";
import { browserLanguage, translate } from "./localize/localize";
import { LEGEND_SHARE, NUMBER_GAP, NUMBER_HEIGHT, fitLegend, numbersRoom, plotStyles } from "./plot";
import { PARTS, PERIODS, clock, periodStart, weekNumber } from "./periods";
import type { Period } from "./periods";
import { ROW_PX, drawnScale, fillLimit, filledHeight, filledStyle, spareRoom, validRowStep } from "./rows";
import { decimals, niceUp, twoSided } from "./scale";
import { LINES, SOFT_MAXES, TAX_MODES, shows } from "./types";
import type { Site, UtilityCostCardConfig } from "./types";
import "./utility-price-card";

const HOUR_MS = 3_600_000;
/** A chart with more bars than this has a narrower gap between them. */
const DENSE_FROM = 40;

/** A bar's length in hours, a month's as the average, which is close enough for a soft max. */
const BAR_HOURS = { hour: 1, day: 24, month: 730 } as const;

const PADDING = 16;
const GAP = 12;
// Each part's height, which the texts kept to one line make the same at every width. The card's least height is
// worked out from them, so from its settings alone.
const HEADER_HEIGHT = 24;
const COMPACT_HEIGHT = 40;
/** The one-row head on two lines, the name and the period over the total, in a card narrower than 300 px. */
const COMPACT_NARROW_HEIGHT = 60;
const PERIODS_HEIGHT = 28;
const EARLIER_HEIGHT = 36;
const LABEL_HEIGHT = 18;
const TOTAL_HEIGHT = 40;
const CONSUMPTION_HEIGHT = 18;
/** The line of costs and income, on a site that has both. */
const SIDES_HEIGHT = 18;
const ESTIMATE_HEIGHT = 118;
const ESTIMATE_LINE_HEIGHT = 16;
const SHARE_HEIGHT = 10;
/** The other side's bar under the share bar, and the gap over it. */
const AGAINST_HEIGHT = 8;
const CHART_HEIGHT = 120;
const CHART_PART_HEIGHT = CHART_HEIGHT + 18 + 16;
/** The least a held card's bars are drawn in, which still has room for a scale of four steps. */
const CHART_LEAST_HEIGHT = 76;
const LEGEND_HEIGHT = 20;
// The least of the bill or the legend that stays in view when the card is held lower than them.
const LIST_HEIGHT = 48;

export class UtilityCostCard extends LitElement {
    @property({ attribute: false }) public hass?: HomeAssistant;
    @property({ attribute: false }) public layout?: string;
    @state() private config?: UtilityCostCardConfig;
    @state() private site?: Site;
    @state() private view?: View;
    /** A text key of what went wrong reading the site. */
    @state() private failed?: string;
    /** The period picked in the card, until the page is loaded again. */
    @state() private picked?: Period;
    /** How many periods back from the current one. */
    @state() private offset = 0;
    /** The half of the share bar the pointer is over, which its numbers are shown under. */
    @state() private sharing?: "left" | "right";
    /** The bar the pointer is over, by its place from the left. */
    @state() private hovered?: number;
    @state() private filled = 0;
    /** Held to a height that leaves a row or more over the parts, which then stay at the top. */
    @state() private topped = false;

    private readonly statistics = new StatisticsCache();
    private timer?: number;
    private frame?: number;
    /** Counts the reads started, so an answer that a later read has overtaken is dropped. */
    private reads = 0;
    private readonly resizes = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(() => this.measureSoon());

    constructor() {
        super();
        // Fades the list's edges while the card is held to a height, through the card's own lifecycle.
        new ScrollFade(
            this,
            () => (this.held() ? [...this.renderRoot.querySelectorAll<HTMLElement>(".list")] : []),
            () => scrollIndicator(this.config ?? {}, DEFAULT_SCROLL_INDICATOR),
        );
    }

    public static getConfigElement(): HTMLElement {
        return document.createElement("utility-cost-card-editor");
    }

    /** The first site there is, so the card picker's preview shows a bill. */
    public static async getStubConfig(hass?: HomeAssistant): Promise<Record<string, unknown>> {
        try {
            const entries = await hass?.callWS?.<{ entry_id: string }[]>({ type: "config_entries/get", domain: DOMAIN });
            return entries?.length ? { site: entries[0].entry_id } : {};
        } catch {
            return {};
        }
    }

    public setConfig(config: UtilityCostCardConfig): void {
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
        if (config.period != null && !PERIODS.includes(config.period)) {
            throw fail("invalid_period");
        }
        if (config.tax != null && !TAX_MODES.includes(config.tax)) {
            throw fail("invalid_tax");
        }
        if (config.lines != null && !LINES.includes(config.lines)) {
            throw fail("invalid_lines");
        }
        if (SOFT_MAXES.some((key) => config[key] != null && !(Number.isFinite(config[key]) && config[key]! > 0))) {
            throw fail("invalid_soft_max");
        }
        if (config.site !== this.config?.site) {
            this.site = undefined;
            this.view = undefined;
            this.failed = undefined;
            this.picked = undefined;
            this.offset = 0;
            this.statistics.clear();
        }
        this.config = config;
    }

    /** In units of 50 px, for a masonry view. */
    public getCardSize(): number {
        return heightCardSize(this.config ?? {}, Math.ceil(this.minimumHeight() / 50), this.minimumHeight());
    }

    /** The chart's bars and the bill's amounts need about a phone's section, so the card takes a whole section. */
    public getGridOptions(): Record<string, unknown> {
        return { columns: 12, min_columns: this.narrowable() ? 6 : 12, rows: "auto", min_rows: gridMinRows(this.minimumHeight()) };
    }

    /** Whether the card fits in half a section: with the one-row head and neither a chart nor a bill, which need the width. */
    private narrowable(): boolean {
        const config = this.config;
        const full = shows(config, "show_periods") || shows(config, "show_earlier");
        return !full && !shows(config, "show_chart") && !shows(config, "show_bill");
    }

    /** The columns the card has in a sections view: 12, a whole section, unless the layout tab gave it fewer. */
    private columns(): number {
        const config = this.config as { grid_options?: { columns?: unknown }; layout_options?: { grid_columns?: unknown } } | undefined;
        const columns = config?.grid_options ? config.grid_options.columns : config?.layout_options?.grid_columns;
        const older = !config?.grid_options;
        return typeof columns === "number" ? columns * (older ? 3 : 1) : 12;
    }

    public connectedCallback(): void {
        super.connectedCallback();
        this.timer = window.setInterval(() => void this.read(), REFRESH_MS);
        // Back on the page, what was read may be old. The first time, the first update reads.
        if (this.hasUpdated) {
            void this.read();
        }
    }

    public disconnectedCallback(): void {
        super.disconnectedCallback();
        window.clearInterval(this.timer);
        this.resizes?.disconnect();
        cancelAnimationFrame(this.frame ?? 0);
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
        if (changed.has("config") || changed.has("picked") || changed.has("offset") || (changed.has("hass") && !changed.get("hass"))) {
            void this.read();
        }
    }

    /** The share of the chart's height the legend takes. */
    @state() private headroom = 0;
    /** Whether the legend reaches over the cost's numbers on the left, as it always does over the line's on the right. */
    @state() private reaches = false;

    protected render(): TemplateResult | typeof nothing {
        if (!this.hass || !this.config) {
            return nothing;
        }
        const message = !this.config.site ? "no_site" : (this.failed ?? (this.site && this.view ? undefined : ""));
        if (message !== undefined) {
            return html`<ha-card class=${this.cardClass()} style=${this.cardStyle()}
                ><div class="content"><div class="part message">${message ? this.text(`common.${message}`) : nothing}</div></div></ha-card
            >`;
        }
        const site = this.site!;
        const view = this.view!;
        const config = this.config;
        const bill = shown(site, view.ledger, view.period, this.options());
        const entries = !shows(config, "show_bill") && shows(config, "show_legend") ? this.legend(site, bill) : nothing;
        const chart = shows(config, "show_chart") ? this.chart(site, view, entries) : nothing;
        const full = shows(config, "show_periods") || shows(config, "show_earlier");
        return html`
            <ha-card class=${this.cardClass()} style=${this.cardStyle()}>
                <div class="content">
                    ${full ? this.header(site, view, bill) : this.compact(site, view, bill)}
                    ${full && shows(config, "show_estimate") && this.boxed() ? this.estimate(site, view, bill) : nothing}
                    ${shows(config, "show_share") ? this.share(site, bill) : nothing} ${chart}
                    ${
                        shows(config, "show_bill")
                            ? this.bill(site, bill)
                            : entries !== nothing && chart === nothing
                              ? html`<div class="part list legend">${entries}</div>`
                              : nothing
                    }
                </div>
            </ha-card>
        `;
    }

    protected updated(): void {
        const card = this.renderRoot.querySelector("ha-card");
        if (card && this.isConnected) {
            this.resizes?.observe(card);
            this.measureSoon();
        }
    }

    /** Reads the site, and the period shown with what the options need of its history. */
    private async read(): Promise<void> {
        const hass = this.hass;
        const entry = this.config?.site;
        if (!hass?.callWS || !entry || !this.isConnected) {
            return;
        }
        const read = ++this.reads;
        try {
            const site = await hass.callWS<Site>({ type: `${DOMAIN}/site`, entry_id: entry });
            const period = this.periodOf(site);
            const wants = {
                chart: shows(this.config, "show_chart"),
                previous: shows(this.config, "show_estimate"),
                line: shows(this.config, "show_usage"),
            };
            const view = period ? await loadView(hass, this.statistics, site, entry, period, this.offset, Date.now(), wants) : undefined;
            if (read !== this.reads) {
                return;
            }
            this.site = site;
            this.view = view;
            this.failed = view ? undefined : "unavailable";
        } catch (error) {
            if (read !== this.reads) {
                return;
            }
            const missing = (error as { code?: string })?.code === "not_found";
            // What was read earlier stays in view over a passing failure, such as a restart.
            if (missing || !this.site) {
                this.failed = missing ? "not_found" : "unavailable";
            }
        }
    }

    /** The periods the site follows, shortest first. */
    private followed(site: Site): Period[] {
        return PERIODS.filter((period) => site.periods[period]);
    }

    /** The period picked in the card, else the configured one, else the month, else the site's longest. */
    private periodOf(site: Site): Period | undefined {
        const followed = this.followed(site);
        return (
            [this.picked, this.config?.period, "month" as Period].find((period) => period && followed.includes(period)) ?? followed.at(-1)
        );
    }

    private options(): Options {
        return {
            tax: this.config?.tax ?? "included",
            positive: this.config?.positive ?? (this.site ? defaultPositive(this.site) : "costs"),
            hidden: this.config?.hidden_elements ?? [],
            picked: this.config?.picked_items ?? [],
            colors: this.config?.colors ?? {},
            removed: this.text("card.removed"),
        };
    }

    private pick(period: Period): void {
        this.picked = period;
        this.offset = 0;
    }

    /**
     * The price per unit now, in the price unit: what the site's own meter costs, or on a site that sells, what its income
     * elements pay. None while a price isn't known.
     */
    private priceNow(site: Site): number | null {
        if (!sells(site)) {
            return site.prices.total;
        }
        const prices = site.elements.filter((element) => element.income).map((element) => site.prices[element.id]);
        return prices.length && prices.every((price) => price != null) ? prices.reduce((sum: number, price) => sum + price!, 0) : null;
    }

    /** The two sides of a bill that has both, the side that counts up first, positive and with tax unless it is left out. */
    private sides(site: Site, bill: Shown): TemplateResult | typeof nothing {
        if (!bill.against.length) {
            return nothing;
        }
        const sum = (segments: Segment[]) => segments.reduce((total, segment) => total + segment.value, 0);
        const [up, down] = this.options().positive === "costs" ? ["card.costs", "card.income"] : ["card.income", "card.costs"];
        return html`<div class="sides">
            ${this.text(up).replace("{amount}", this.money(site, sum(bill.segments)))} ·
            ${this.text(down).replace("{amount}", this.money(site, sum(bill.against)))}
        </div>`;
    }

    private header(site: Site, view: View, bill: Shown): TemplateResult {
        const config = this.config!;
        const price = this.priceNow(site);
        const [label, detail] = this.label(view);
        const followed = this.followed(site);
        const fees = this.fees(site, bill);
        return html`
            <div class="part header">
                <ha-icon .icon=${ICONS[site.utility ?? ""] ?? ICONS.other}></ha-icon>
                <span class="name" title=${this.heading(site)}>${this.heading(site)}</span>
                ${
                    shows(config, "show_price") && price != null
                        ? html`<span class="price"
                              ><span class="price-label">${this.text(sells(site) ? "card.sale_now" : "card.price_now")} </span
                              ><b>${this.price(site, price)}</b></span
                          >`
                        : nothing
                }
            </div>
            ${
                shows(config, "show_periods") && followed.length > 1
                    ? html`<div class="part periods" role="group">
                          ${followed.map(
                              (period) =>
                                  html`<button
                                      type="button"
                                      class=${period === view.period ? "on" : ""}
                                      aria-pressed=${period === view.period}
                                      @click=${() => this.pick(period)}
                                  >
                                      ${this.text(`periods.${period}`)}
                                  </button>`,
                          )}
                      </div>`
                    : nothing
            }
            ${
                shows(config, "show_earlier")
                    ? html`<div class="part earlier">
                          <button
                              type="button"
                              ?disabled=${!view.earlier}
                              title=${this.text("card.earlier")}
                              aria-label=${this.text("card.earlier")}
                              @click=${() => (this.offset -= 1)}
                          >
                              <ha-icon icon="mdi:chevron-left"></ha-icon>
                          </button>
                          <div class="label">${label}<small>${detail}</small></div>
                          <button
                              type="button"
                              ?disabled=${view.current}
                              title=${this.text("card.later")}
                              aria-label=${this.text("card.later")}
                              @click=${() => (this.offset += 1)}
                          >
                              <ha-icon icon="mdi:chevron-right"></ha-icon>
                          </button>
                      </div>`
                    : html`<div class="part plain-label">${label}</div>`
            }
            <div class="part amount">
                <div class="total-row">
                    <div class="total">${this.money(site, bill.total)}</div>
                    ${
                        fees
                            ? // On a narrow card the text is cut, and its title still has it whole.
                              html`<small class="fees" title=${fees}>${fees}</small>`
                            : nothing
                    }
                </div>
                ${shows(config, "show_consumption") ? html`<div class="consumption">${this.consumption(site, view, bill)}</div>` : nothing}
                ${this.sides(site, bill)} ${shows(config, "show_estimate") && !this.boxed() ? this.estimateLine(site, view, bill) : nothing}
            </div>
        `;
    }

    /** Without the period switch and the earlier periods, the whole head is one row. */
    private compact(site: Site, view: View, bill: Shown): TemplateResult {
        const config = this.config!;
        const guess = shows(config, "show_estimate") ? this.estimated(site, view, bill) : undefined;
        const averages = shows(config, "show_consumption");
        const short = (value: number | undefined) =>
            averages && value !== undefined ? this.text("card.average_short").replace("{price}", this.price(site, value)) : undefined;
        const paid = averagePrice(site, bill, view.ledger.consumption);
        const price = shows(config, "show_price") ? this.priceNow(site) : undefined;
        // A site whose price doesn't vary has paid on average what it pays now, and is given the price once, as it is.
        const flat = averages && this.samePrice(paid, price);
        const average = flat ? undefined : short(paid);
        // The unit is said once on one row, with the average, and on two lines with both, as they are at the line's ends.
        const [nowBefore, nowAfter] = this.text("card.now").split("{price}");
        const now =
            price == null
                ? undefined
                : flat
                  ? html`<span>${this.price(site, price)}</span>`
                  : html`<span class="now ${average ? "" : "alone"}"
                        >${nowBefore}${this.number(price, 2)}<span class="unit"> ${site.price_unit}</span>${nowAfter}</span
                    >`;
        const said = price == null ? undefined : flat ? this.price(site, price) : `${nowBefore}${this.price(site, price)}${nowAfter}`;
        // The estimate's average says something only when the rest of the period would change it.
        const whole = guess && averages ? this.estimatedAverage(site, view) : undefined;
        const [before, after] = this.text("card.estimate_short").split("{amount}");
        const [label, , brief] = this.label(view);
        const period = brief ? html`<span class="long">${label}</span><span class="brief">${brief}</span>` : label;
        return html`<div class="part compact">
            <div class="badge"><ha-icon .icon=${ICONS[site.utility ?? ""] ?? ICONS.other}></ha-icon></div>
            <div class="names">
                <b title=${this.heading(site)}>${this.heading(site)}</b>
                <span class="period">${period}</span>
            </div>
            ${
                guess
                    ? html`<div class="guess">
                          <span>${before}<b>${this.money(site, guess.total, 0)}</b>${after}</span>
                          <small>${this.samePrice(whole, paid) ? nothing : (short(whole) ?? nothing)}</small>
                      </div>`
                    : nothing
            }
            <div class="value">
                <span title=${this.fees(site, bill) ?? nothing}>${this.money(site, bill.total)}</span>
                <small title=${[average, said].filter(Boolean).join(" · ")}
                    >${average ? html`<span>${average}</span>` : nothing}${now ?? nothing}</small
                >
            </div>
        </div>`;
    }

    /** When the period under way gets its estimate, as the card says it, while the site's history is too short for one. */
    private estimateFrom(view: View): string | undefined {
        if (view.estimateFrom === undefined) {
            return undefined;
        }
        const format = (at: number, options: Intl.DateTimeFormatOptions) =>
            new Intl.DateTimeFormat(this.language(), { ...options, timeZone: this.zone() }).format(at);
        const at = view.estimateFrom;
        // A week's and a month's come at midnight and are told by the date, a day's and a year's at the hour the history began.
        const clock = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "numeric", hourCycle: "h23", timeZone: this.zone() });
        const midnight = clock
            .formatToParts(at)
            .filter((part) => part.type === "hour" || part.type === "minute")
            .every((part) => Number(part.value) === 0);
        const thisYear = format(at, { year: "numeric" }) === format(Date.now(), { year: "numeric" });
        const options: Intl.DateTimeFormatOptions = {
            day: "numeric",
            month: "numeric",
            ...(thisYear ? {} : { year: "numeric" }),
            ...(midnight ? {} : { hour: "numeric", minute: "2-digit" }),
        };
        return this.text("card.estimate_from").replace("{date}", format(at, options));
    }

    /**
     * What the period's total holds in fixed fees, as the card says it, or undefined when it holds none. The chart's bars
     * leave out a fee whose period is longer than a bar's, so this tells the total and the bars apart.
     */
    private fees(site: Site, bill: Shown): string | undefined {
        const fees = bill.elements
            .flatMap((element) => element.items)
            .filter((item) => item.item.kind === "fixed_fee")
            .reduce((sum, item) => sum + item.value, 0);
        return Math.abs(fees) > 0.005 ? this.text("card.includes_fees").replace("{amount}", this.money(site, fees)) : undefined;
    }

    /** Whether two prices per unit read the same as the card shows them. */
    private samePrice(one: number | null | undefined, other: number | null | undefined): boolean {
        return one != null && other != null && this.number(one, 2) === this.number(other, 2);
    }

    /** The average price of the whole period as estimated: this one so far and the rest as estimated. */
    private estimatedAverage(site: Site, view: View): number | undefined {
        const whole = add(add(emptyLedger(), view.ledger), view.rest!);
        return averagePrice(site, shown(site, whole, view.period, this.options()), whole.consumption);
    }

    /**
     * What the one-row head gives up when its texts don't fit: first the estimate, then the period's long name for its
     * brief one. The price now goes by itself, wrapped onto a line that isn't shown.
     */
    private fitHead(): void {
        const head = this.renderRoot.querySelector<HTMLElement>(".compact");
        const name = head?.querySelector<HTMLElement>(".names b");
        const period = head?.querySelector<HTMLElement>(".period");
        if (!head || !name || !period) {
            return;
        }
        head.classList.remove("no-guess", "brief-period");
        const cut = (element: HTMLElement) => element.scrollWidth > element.clientWidth;
        const now = head.querySelector<HTMLElement>(".now");
        const average = now?.previousElementSibling as HTMLElement | null | undefined;
        if (cut(name) || cut(period) || (now && average && now.offsetTop > average.offsetTop)) {
            head.classList.add("no-guess");
        }
        // On two lines the name and the period share a line, so a cut name is helped by a shorter period too.
        const shared = getComputedStyle(period.parentElement!).flexDirection === "row";
        if (cut(period) || (shared && cut(name))) {
            head.classList.add("brief-period");
        }
    }

    private consumption(site: Site, view: View, bill: Shown): TemplateResult {
        const used = view.ledger.consumption;
        const paid = averagePrice(site, bill, used);
        // Left out when the head's price now already says the same.
        const average = shows(this.config, "show_price") && this.samePrice(paid, this.priceNow(site)) ? undefined : paid;
        const selling = sells(site);
        return html`${selling ? `${this.text("card.sold")} ` : nothing}<b>${this.number(used, used < 10 ? 2 : 1)}${site.unit ? ` ${site.unit}` : ""}</b>${
            average === undefined
                ? nothing
                : html` · ${this.text("card.average").replace("{price}", "")}<b>${this.price(site, average)}</b>`
        }`;
    }

    /** The whole period's estimate, when this is the current period and the history has what its rest is counted from. */
    private estimated(site: Site, view: View, bill: Shown): { rest: number; total: number } | undefined {
        if (!view.rest) {
            return undefined;
        }
        const rest = shown(site, view.rest, view.period, this.options()).total;
        return { rest, total: bill.total + rest };
    }

    private estimate(site: Site, view: View, bill: Shown): TemplateResult | typeof nothing {
        const row = (label: string, value: TemplateResult | string, strong = false) =>
            html`<div class="row">
                <span class="row-label" title=${label}>${label}</span>${strong ? html`<b>${value}</b>` : html`<span>${value}</span>`}
            </div>`;
        const previous = view.previous && shown(site, view.previous, view.period, this.options()).total;
        const guess = this.estimated(site, view, bill);
        if (!guess) {
            // An hour has no estimate, and a part of one doesn't compare with a whole one.
            const from = this.estimateFrom(view);
            return previous === undefined && !from
                ? nothing
                : html`<div class="part estimate">
                      ${from ? html`<div class="row"><span class="row-label" title=${from}>${from}</span></div>` : nothing}
                      ${
                          previous === undefined
                              ? nothing
                              : row(
                                    this.text("card.previous"),
                                    html`${this.money(site, previous)} ${view.current ? nothing : this.change(bill.total, previous)}`,
                                )
                      }
                  </div>`;
        }
        const rest = view.rated ? this.text("card.rest_rate").replace("{days}", String(RATE_DAYS)) : this.text("card.rest");
        const same = view.previousSame && shown(site, view.previousSame, view.period, this.options()).total;
        return html`<div class="part estimate">
            ${row(this.text("card.estimate"), this.money(site, guess.total), true)}
            <div class="progress"><i style="width: ${view.elapsed * 100}%"></i></div>
            ${row(this.text("card.so_far"), this.money(site, bill.total))}
            ${row(rest, `${guess.rest < 0 ? "−" : "+"} ${this.money(site, Math.abs(guess.rest))}`)}
            ${
                previous === undefined || same === undefined
                    ? nothing
                    : html`${row(this.text("card.previous_same"), html`${this.money(site, same)} ${this.change(bill.total, same)}`)}
                      ${row(this.text("card.previous_whole"), this.money(site, previous))}`
            }
        </div>`;
    }

    /** The estimate as a line under the total, for a card held too low for the estimate's box. */
    private estimateLine(site: Site, view: View, bill: Shown): TemplateResult | typeof nothing {
        const guess = this.estimated(site, view, bill);
        if (guess) {
            return html`<div class="estimate-line">${this.text("card.estimate")} <b>${this.money(site, guess.total)}</b></div>`;
        }
        const from = this.estimateFrom(view);
        if (from) {
            return html`<div class="estimate-line">${from}</div>`;
        }
        if (!view.previous) {
            return nothing;
        }
        const previous = shown(site, view.previous, view.period, this.options()).total;
        return html`<div class="estimate-line">
            ${this.text("card.previous")} <b>${this.money(site, previous)}</b> ${view.current ? nothing : this.change(bill.total, previous)}
        </div>`;
    }

    /**
     * How much more or less `value` is than `against`, in percent of the amount `against` is, as either can be under zero
     * when income counts. More is worse when costs count up, and better when income does.
     */
    private change(value: number, against: number): TemplateResult {
        const percent = ((value - against) / Math.abs(against)) * 100;
        if (!Number.isFinite(percent) || Math.abs(percent) < 0.5) {
            return html`<span class="change">${this.text("card.no_change")}</span>`;
        }
        const worse = percent > 0 === (this.options().positive === "costs");
        return html`<span class="change ${worse ? "worse" : "better"}"
            >${percent > 0 ? "▲" : "▼"} ${this.number(Math.abs(percent), 0)} %</span
        >`;
    }

    private segments(site: Site, segments: Segment[], total: number, along: "width" | "height", titled = true): TemplateResult[] {
        return segments
            .filter((segment) => segment.value > 0)
            .map(
                (segment) =>
                    html`<i
                        title=${titled ? `${segment.name} ${this.money(site, segment.value)}` : nothing}
                        style="${along}: ${(segment.value / total) * 100}%; background: ${segment.color}"
                    ></i>`,
            );
    }

    private share(site: Site, bill: Shown): TemplateResult {
        const segments = bill.segments.filter((segment) => segment.value > 0);
        const against = bill.against.filter((segment) => segment.value > 0);
        const sum = (parts: Segment[]) => parts.reduce((total, segment) => total + segment.value, 0);
        // The other side on the same scale under it, so it shows how much of the first it covers.
        const whole = Math.max(sum(segments), sum(against)) || 1;
        const shares = sum(segments) || 1;
        const side = (event: PointerEvent) => {
            if (event.pointerType === "touch") {
                return;
            }
            const bar = (event.currentTarget as HTMLElement).getBoundingClientRect();
            this.sharing = event.clientX - bar.left < bar.width / 2 ? "left" : "right";
        };
        return html`<div class="part share" @pointermove=${side} @pointerleave=${() => (this.sharing = undefined)}>
            <div class="share-bar" role="img" aria-label=${this.text("card.share")}>
                ${this.segments(site, segments, whole, "width", false)}
            </div>
            ${
                bill.against.length
                    ? html`<div class="share-bar against" aria-hidden="true">${this.segments(site, against, whole, "width", false)}</div>`
                    : nothing
            }
            ${
                this.sharing
                    ? html`<div class="tip" style="${this.sharing}: 0" aria-hidden="true">
                          ${segments.map(
                              (segment) =>
                                  html`<span
                                      ><span><i class="dot" style="background: ${segment.color}"></i>${segment.name}</span
                                      ><span
                                          >${this.money(site, segment.value)} · ${this.number((segment.value / shares) * 100, 0)} %</span
                                      ></span
                                  >`,
                          )}
                          ${against.map(
                              (segment) =>
                                  html`<span
                                      ><span><i class="dot" style="background: ${segment.color}"></i>${segment.name}</span
                                      ><span>${this.money(site, -segment.value)}</span></span
                                  >`,
                          )}
                          <span><span>${this.text("card.total")}</span><b>${this.money(site, bill.total)}</b></span>
                      </div>`
                    : nothing
            }
        </div>`;
    }

    /** The bars and the line, with the legend's entries over them. */
    private chart(site: Site, view: View, entries: TemplateResult | typeof nothing): TemplateResult | typeof nothing {
        const part = PARTS[view.period];
        if (!view.columns || !part) {
            return nothing;
        }
        const options = this.options();
        const columns = view.columns.map((column) => ({ column, bill: shown(site, column.ledger, part, options) }));
        const sum = (segments: Segment[]) => segments.reduce((total, segment) => total + segment.value, 0);
        const top = Math.max(...columns.map((column) => sum(column.bill.segments)), 0);
        // The other side goes down from zero, as income does under costs.
        const bottom = Math.max(...columns.map((column) => sum(column.bill.against)), 0);
        // A chart whose tallest bar is under five cents is read in tenths of a cent, as it would otherwise show zeros.
        const tallest = Math.max(top, bottom);
        const digits = tallest > 0 && tallest < 0.05 ? 3 : 2;
        // The line is drawn by what was consumed per hour, so stretches of different lengths share a scale.
        const rates = (view.line ?? [])
            .filter((point) => point.end > point.start)
            .map((point) => ({ at: (point.start + point.end) / 2, rate: (point.amount * HOUR_MS) / (point.end - point.start) }));
        const most = Math.max(...rates.map((point) => point.rate), 0);
        // A bar opens its own period, where the site follows it and the period switch is there as the way back.
        const opens = Boolean(site.periods[part]) && shows(this.config, "show_periods");
        const hovered = this.hovered === undefined ? undefined : columns[this.hovered];
        // Both scales have the same steps, so one set of lines across the chart serves the bars and the line. The line's
        // starts at zero, so it has only the steps over it. A soft max is a floor for a scale, so small amounts look
        // small. Both are per hour, and the cost's is counted for a bar's hours.
        const costFloor = (this.config?.cost_soft_max ?? 0) * BAR_HOURS[part];
        const rateFloor = this.config?.consumption_soft_max ?? 0;
        const cost = twoSided(Math.max(top, costFloor), bottom);
        const above = cost.steps - cost.below;
        const rate = { step: niceUp(Math.max(most, rateFloor) / Math.max(above, 1)) };
        // Under the legend the scales end as far over the bars and the line as it needs, if not at a step further up already.
        const reach = Math.max(cost.step ? top / cost.step : 0, rate.step ? most / rate.step : 0);
        const covered = entries === nothing ? 0 : this.headroom;
        const steps = Math.max(cost.steps, (reach + cost.below) / (1 - Math.min(covered, LEGEND_SHARE)));
        const highest = Math.floor(steps + 1e-9) - cost.below;
        // In steps from zero, the highest first. The lowest is the chart's bottom edge, which has a line of its own.
        const ticks = Array.from({ length: highest + cost.below }, (_, index) => highest - index);
        const at = (tick: number) => ((tick + cost.below) / steps) * 100;
        const costTop = cost.step * steps || 1;
        const rateTop = rate.step * (steps - cost.below) || 1;
        const zero = at(0);
        const currency =
            new Intl.NumberFormat(this.language(), { style: "currency", currency: site.currency })
                .formatToParts(0)
                .find((piece) => piece.type === "currency")?.value ?? site.currency;
        // Zero goes without saying, the first number says the unit, and the consumption has no steps under zero.
        const numbers = (step: number, unit: string, kind: string) =>
            step
                ? [...ticks, ...(kind === "cost" && cost.below ? [-cost.below] : [])]
                      .filter((tick) => (kind === "cost" ? tick !== 0 : tick > 0))
                      // One under the legend is left out, and the unit is said by the next.
                      .filter((tick) => 100 - at(tick) >= covered * 100 || (kind === "cost" && !this.reaches))
                      .map((tick, index) => ({ tick, text: `${this.number(tick * step, decimals(step))}${index ? "" : ` ${unit}`}` }))
                : [];
        const costNumbers = numbers(cost.step, currency, "cost");
        const rateNumbers = most > 0 ? numbers(rate.step, this.rateUnit(site), "rate") : [];
        // Every number over zero, as those under it are never beside the legend.
        const costRoom = cost.step
            ? ticks.filter((tick) => tick > 0).map((tick) => this.number(tick * cost.step, decimals(cost.step)))
            : [];
        const side = (shown: { tick: number; text: string }[], kind: string) =>
            html`<div class="numbers ${kind}" aria-hidden="true">
                ${kind === "cost" ? html`<i data-room=${numbersRoom(costRoom, currency)}></i>` : nothing}
                ${shown.map(({ tick, text }) => html`<span style="top: ${`min(${100 - at(tick)}%, 100% - ${NUMBER_HEIGHT + 2 * NUMBER_GAP}px)`}">${text}</span>`)}
            </div>`;
        const dense = columns.length > DENSE_FROM;
        const gap = dense ? 1 : 2;
        return html`<div class="part chart">
            <div class="plot">
                <div
                    class="bars ${dense ? "dense" : ""}"
                    role="group"
                    aria-label=${this.text("card.chart")}
                    @pointermove=${(event: PointerEvent) => this.hover(event, columns.length)}
                    @pointerleave=${() => (this.hovered = undefined)}
                >
                    ${ticks.filter((tick) => at(tick) > 0.01 && at(tick) < 99.99).map((tick) => html`<i class="grid ${tick === 0 ? "zero" : ""}" style="bottom: ${at(tick)}%"></i>`)}
                    ${columns.map(({ column, bill: columnBill }, index) => {
                        const edge = index === 0 ? "first" : index === columns.length - 1 ? "last" : "";
                        const label = `${this.columnLabel(part, column)} ${this.money(site, columnBill.total, digits)}`;
                        const bars = column.future
                            ? nothing
                            : cost.below
                              ? this.stacks(site, columnBill, costTop, zero)
                              : this.segments(site, columnBill.segments, costTop, "height", false);
                        return opens && !column.future
                            ? html`<button
                                  type="button"
                                  class="column ${edge} ${column.current ? "current" : ""}"
                                  aria-label=${label}
                                  @click=${() => this.open(part, column.start)}
                              >
                                  ${bars}
                              </button>`
                            : html`<div class="column ${edge} ${column.current ? "current" : ""}" role="img" aria-label=${label}>
                                  ${bars}
                              </div>`;
                    })}
                    ${
                        most > 0
                            ? html`<svg
                                  class="usage-line"
                                  viewBox="0 0 ${columns.length} 100"
                                  preserveAspectRatio="none"
                                  aria-hidden="true"
                              >
                                  <polyline
                                      points=${rates
                                          .map(
                                              (point) =>
                                                  `${this.across(view.columns!, point.at).toFixed(3)},${(100 - zero - (point.rate / rateTop) * (100 - zero)).toFixed(2)}`,
                                          )
                                          .join(" ")}
                                  />
                              </svg>`
                            : nothing
                    }
                    ${side(costNumbers, "cost")}${side(rateNumbers, "rate")}
                    ${entries === nothing ? nothing : html`<div class="legend inside">${entries}</div>`}
                    ${hovered ? this.tip(site, part, hovered.column, hovered.bill, digits, this.hovered! / columns.length) : nothing}
                </div>
            </div>
            <div class="axis-row">
                <div class="axis">
                    ${this.axis(view, part).map((entry) => {
                        // The bars' gaps are between them only, so a bar's middle isn't quite its share of the width. A
                        // label that would reach past the chart is nudged in, by its width as its characters make it.
                        const middle = `(100% + ${gap}px) * ${((entry.place + 0.5) / columns.length).toFixed(4)} - ${gap / 2}px`;
                        const half = `${(entry.label.length * 0.55).toFixed(2)}ch`;
                        return html`<span style="left: ${`clamp(${half}, ${middle}, 100% - ${half})`}">${entry.label}</span>`;
                    })}
                </div>
            </div>
        </div>`;
    }

    /** A bar with both sides: the side that counts up over zero, the other under it, and a mark at what they come to. */
    private stacks(site: Site, bill: Shown, span: number, zero: number): TemplateResult {
        const sum = (segments: Segment[]) => segments.reduce((total, segment) => total + segment.value, 0);
        const up = sum(bill.segments);
        const down = sum(bill.against);
        return html`<span class="stack up" style="bottom: ${zero}%; height: ${(up / span) * 100}%"
                >${this.segments(site, bill.segments, up || 1, "height", false)}</span
            ><span class="stack down" style="top: ${100 - zero}%; height: ${(down / span) * 100}%"
                >${this.segments(site, bill.against, down || 1, "height", false)}</span
            >${up > 0 && down > 0 ? html`<i class="net" style="bottom: ${zero + ((up - down) / span) * 100}%"></i>` : nothing}`;
    }

    /** What the bar under the pointer holds: its cost by element and its consumption. */
    private tip(site: Site, part: Period, column: Column, bill: Shown, digits: number, across: number): TemplateResult {
        const segments = [
            ...bill.segments.filter((segment) => segment.value > 0),
            ...bill.against.filter((segment) => segment.value > 0).map((segment) => ({ ...segment, value: -segment.value })),
        ];
        const used = column.ledger.consumption;
        // On the bar's far side from the nearer edge, so it is never cut by the card.
        const side = across < 0.5 ? `left: ${(across + 1 / 48) * 100}%` : `right: ${(1 - across + 1 / 48) * 100}%`;
        return html`<div class="tip" style=${side} aria-hidden="true">
            <b>${this.columnLabel(part, column)}</b>
            <span><span>${this.text("card.total")}</span><b>${this.money(site, bill.total, digits)}</b></span>
            ${
                segments.length > 1
                    ? segments.map(
                          (segment) =>
                              html`<span
                                  ><span><i class="dot" style="background: ${segment.color}"></i>${segment.name}</span
                                  ><span>${this.money(site, segment.value, digits)}</span></span
                              >`,
                      )
                    : nothing
            }
            ${
                column.future || !shows(this.config, "show_usage")
                    ? nothing
                    : html`<span
                          ><span>${this.text(sells(site) ? "card.sold_total" : "card.used")}</span
                          ><span>${this.number(used, 0, used < 10 ? 2 : 1)}${site.unit ? ` ${site.unit}` : ""}</span></span
                      >`
            }
        </div>`;
    }

    /** Follows a mouse or a pen over the bars. A finger's touch opens the bar instead. */
    private hover(event: PointerEvent, count: number): void {
        if (event.pointerType === "touch") {
            return;
        }
        const plot = (event.currentTarget as HTMLElement).getBoundingClientRect();
        const index = Math.floor(((event.clientX - plot.left) / plot.width) * count);
        this.hovered = index >= 0 && index < count ? index : undefined;
    }

    /** Where a moment is along the bars, in bars from the left, by its share of the bar it is in. */
    private across(columns: Column[], at: number): number {
        const index = columns.findIndex((column) => at < column.end);
        const column = columns[index];
        return column ? index + Math.max(at - column.start, 0) / (column.end - column.start) : columns.length;
    }

    /** Shows the period a bar stands for: a day's hour, a week's or a month's day, a year's month. */
    private open(part: Period, start: number): void {
        const zone = this.zone();
        const span = { hour: HOUR_MS, day: 24 * HOUR_MS, month: BAR_HOURS.month * HOUR_MS }[part as "hour" | "day" | "month"];
        this.hovered = undefined;
        this.picked = part;
        // Rounded, as a day is an hour off its length when the clocks change, and a month up to some days.
        this.offset = Math.round((periodStart(part, start, zone) - periodStart(part, Date.now(), zone)) / span);
    }

    /** The unit of consumption per hour. An energy's hours cancel out, so kWh an hour is kW. */
    private rateUnit(site: Site): string {
        const power = /^(.*W)h$/.exec(site.unit ?? "")?.[1];
        return power ?? (site.unit ? `${site.unit}/h` : "/h");
    }

    private bill(site: Site, bill: Shown): TemplateResult {
        const config = this.config!;
        const mode = this.options().tax;
        const several = this.several(site, bill);
        const rates = [...new Set(bill.elements.map((element) => element.element.tax).filter((rate) => rate > 0))];
        return html`<div class="part list bill">
            ${bill.elements.map(
                (element) => html`
                    ${
                        several
                            ? html`<div class="element">
                                  <span class="line-name" title=${element.element.name}
                                      ><i class="dot" style="background: ${element.color}"></i>${element.element.name}</span
                                  ><span>${this.money(site, element.value)}</span>
                              </div>`
                            : nothing
                    }
                    ${listed(element, config.lines ?? "all").map(
                        (item) =>
                            html`<div class="item ${several ? "" : "flat"}">
                                <span class="line-name" title=${item.item.name}
                                    >${item.color ? html`<i class="dot" style="background: ${item.color}"></i>` : nothing}${item.item.name}</span
                                ><span>${this.money(site, item.value)}</span>
                            </div>`,
                    )}
                `,
            )}
            <div class="rule"></div>
            ${
                mode === "separate" && bill.tax !== 0
                    ? html`<div class="sum">
                              <span>${this.text("card.before_tax")}</span><span>${this.money(site, bill.beforeTax)}</span>
                          </div>
                          <div class="sum">
                              <span
                                  >${
                                      rates.length === 1
                                          ? this.text("card.tax_rate").replace("{rate}", this.number(rates[0], 0, 2))
                                          : this.text("card.tax")
                                  }</span
                              ><span>${this.money(site, bill.tax)}</span>
                          </div>`
                    : nothing
            }
            <div class="sum big">
                <span>${this.text(mode === "none" && bill.tax !== 0 ? "card.total_before_tax" : "card.total")}</span
                ><span>${this.money(site, bill.total)}</span>
            </div>
            ${
                mode === "included" && bill.tax !== 0
                    ? html`<div class="sum small">
                          <span>${this.text("card.of_which_tax")}</span><span>${this.money(site, bill.tax)}</span>
                      </div>`
                    : nothing
            }
        </div>`;
    }

    /** Whether the bill is told by element: with more than one, or with removed items, which must not pass for the site's own. */
    private several(site: Site, bill: Shown): boolean {
        return site.elements.length > 1 || bill.elements.some((element) => element.element.id === REMOVED);
    }

    /** The legend's entries. Without the bill they tell the colours, when a bar or a chart shows them. */
    private legend(site: Site, bill: Shown): TemplateResult | typeof nothing {
        if (!shows(this.config, "show_share") && !shows(this.config, "show_chart")) {
            return nothing;
        }
        const entries = bill.elements.flatMap((element) => [
            ...(this.several(site, bill) ? [{ name: element.element.name, value: element.value, color: element.color }] : []),
            ...element.items.filter((item) => item.color).map((item) => ({ name: item.item.name, value: item.value, color: item.color! })),
        ]);
        if (!entries.length) {
            return nothing;
        }
        return html`${entries.map(
            (entry) =>
                html`<span
                    ><i class="dot" style="background: ${entry.color}"></i><span>${entry.name}</span> ${this.money(site, entry.value)}</span
                >`,
        )}`;
    }

    /** The period's name, what is said under it, and for a month a brief name for where the long one doesn't fit. */
    private label(view: View): [string, string, string?] {
        const date = (at: number, options: Intl.DateTimeFormatOptions) =>
            new Intl.DateTimeFormat(this.language(), { ...options, timeZone: this.zone() }).format(at);
        const day: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "numeric" };
        switch (view.period) {
            case "hour": {
                const time = (at: number) => clock(at, this.language(), this.zone());
                return [`${time(view.from)}–${time(view.to)}`, date(view.from, day)];
            }
            case "day":
                if (this.offset === 0 || this.offset === -1) {
                    return [this.text(this.offset === 0 ? "card.today" : "card.yesterday"), date(view.from, day)];
                }
                return [date(view.from, { ...day, year: "numeric" }), ""];
            case "week": {
                const short: Intl.DateTimeFormatOptions = { day: "numeric", month: "numeric" };
                return [
                    this.text("card.week").replace("{number}", String(weekNumber(view.from, this.zone()))),
                    `${date(view.from, short)}–${date(view.to - 1, short)}`,
                ];
            }
            case "month": {
                const month = date(view.from, { month: "long", year: "numeric" });
                return [
                    month.charAt(0).toUpperCase() + month.slice(1),
                    "",
                    `${date(view.from, { month: "numeric" })}/${date(view.from, { year: "numeric" })}`,
                ];
            }
            default:
                return [date(view.from, { year: "numeric" }), ""];
        }
    }

    private columnLabel(part: Period, column: Column): string {
        const date = (at: number, options: Intl.DateTimeFormatOptions) =>
            new Intl.DateTimeFormat(this.language(), { ...options, timeZone: this.zone() }).format(at);
        if (part === "hour") {
            const time = (at: number) => clock(at, this.language(), this.zone());
            return `${time(column.start)}–${time(column.end)}`;
        }
        if (part === "month") {
            const month = date(column.start, { month: "long", year: "numeric" });
            return month.charAt(0).toUpperCase() + month.slice(1);
        }
        return date(column.start, { weekday: "short", day: "numeric", month: "numeric" });
    }

    /**
     * A few labels under the bars, each with the place of the bar it is under: every sixth hour of a day, weekdays, days
     * of a month, every other month of a year.
     */
    private axis(view: View, part: Period): { place: number; label: string }[] {
        const columns = view.columns ?? [];
        const format = (options: Intl.DateTimeFormatOptions) =>
            new Intl.DateTimeFormat(this.language(), { ...options, timeZone: this.zone() });
        const under = (place: number, label: string) => ({ place, label });
        if (part === "hour") {
            // By the clock's hour, as a day has 23 or 25 bars when the clocks change. The last bar is named too, so the
            // labels reach both ends.
            const hour = new Intl.DateTimeFormat("en", { hour: "numeric", hourCycle: "h23", timeZone: this.zone() });
            return columns
                .map((column, place) => under(place, String(Number(hour.format(column.start)))))
                .filter((entry) => Number(entry.label) % 6 === 0 || entry.place === columns.length - 1);
        }
        if (view.period === "week") {
            const weekday = format({ weekday: "short" });
            return columns.map((column, place) => under(place, weekday.format(column.start)));
        }
        if (view.period === "year") {
            const month = format({ month: "short" });
            return columns.map((column, place) => under(place, month.format(column.start))).filter((entry) => entry.place % 2 === 0);
        }
        const label = format({ day: "numeric" });
        const last = columns.length - 1;
        return [0, 1, 2, 3, 4]
            .map((step) => Math.round((step * last) / 4))
            .map((place) => under(place, label.format(columns[place].start)));
    }

    private heading(site: Site): string {
        return this.config?.title || site.name;
    }

    private money(site: Site, value: number, digits = 2): string {
        return new Intl.NumberFormat(this.language(), {
            style: "currency",
            currency: site.currency,
            minimumFractionDigits: digits,
            maximumFractionDigits: digits,
        }).format(value);
    }

    private price(site: Site, value: number): string {
        return `${this.number(value, 2)} ${site.price_unit}`;
    }

    private number(value: number, digits: number, most = digits): string {
        return new Intl.NumberFormat(this.language(), { minimumFractionDigits: digits, maximumFractionDigits: most }).format(value);
    }

    /** Home Assistant's own zone, which the integration's periods and the recorder's days are counted in. */
    private zone(): string | undefined {
        return this.hass?.config?.time_zone;
    }

    private language(hass = this.hass): string {
        return hass?.locale?.language ?? hass?.language ?? browserLanguage();
    }

    private text(key: string): string {
        return translate(this.language(), key);
    }

    /**
     * The height the parts need, from the settings alone. The bill, the legend and the chart count for the least they are
     * held to, and the estimate for a line under the total, unless `boxed` asks what the card needs with the estimate's box.
     */
    private minimumHeight(boxed = false): number {
        const config = this.config;
        const parts: number[] = [];
        if (shows(config, "show_periods") || shows(config, "show_earlier")) {
            parts.push(HEADER_HEIGHT);
            if (shows(config, "show_periods")) parts.push(PERIODS_HEIGHT);
            parts.push(shows(config, "show_earlier") ? EARLIER_HEIGHT : LABEL_HEIGHT);
            const estimate = shows(config, "show_estimate");
            parts.push(
                TOTAL_HEIGHT +
                    (shows(config, "show_consumption") ? CONSUMPTION_HEIGHT : 0) +
                    (this.twoSided() ? SIDES_HEIGHT : 0) +
                    (estimate && !boxed ? ESTIMATE_LINE_HEIGHT : 0),
            );
            // The estimate's box, which is lower as a comparison alone and missing without a previous period.
            if (estimate && boxed) parts.push(ESTIMATE_HEIGHT);
        } else {
            // On fewer columns than a section's twelve the card can be narrow enough for the head's two lines.
            parts.push(this.narrowable() && this.columns() < 12 ? COMPACT_NARROW_HEIGHT : COMPACT_HEIGHT);
        }
        if (shows(config, "show_share")) parts.push(SHARE_HEIGHT + (this.twoSided() ? AGAINST_HEIGHT : 0));
        if (shows(config, "show_chart")) parts.push(CHART_PART_HEIGHT - CHART_HEIGHT + CHART_LEAST_HEIGHT);
        if (shows(config, "show_bill")) {
            parts.push(LIST_HEIGHT);
        } else if (shows(config, "show_legend") && shows(config, "show_share") && !shows(config, "show_chart")) {
            parts.push(LEGEND_HEIGHT);
        }
        return 2 * PADDING + parts.reduce((sum, part) => sum + part, 0) + GAP * (parts.length - 1);
    }

    /**
     * Whether the bill has two sides, costs and income, which give the head a line and the share bar a second bar. Known
     * only once the site has been read, unlike the rest of the height.
     */
    private twoSided(): boolean {
        const hidden = this.config?.hidden_elements ?? [];
        const shown = this.site?.elements.filter((element) => !hidden.includes(element.id)) ?? [];
        return shown.some((element) => element.income) && shown.some((element) => !element.income);
    }

    /** Whether the estimate is drawn as its box: when the height follows the content, or is held high enough for the box. */
    private boxed(): boolean {
        const config: HeightConfig = this.config ?? {};
        const rows = config.grid_options ? config.grid_options.rows : config.layout_options?.grid_rows;
        const mode = heightMode(config);
        let room: number | undefined;
        if (this.layout === "grid" && typeof rows === "number") {
            // Home Assistant never gives fewer rows than the card's least.
            room = Math.max(rows, gridMinRows(this.minimumHeight())) * ROW_PX - (ROW_PX - 56);
        } else if (mode === "fixed" && config.height) {
            room = config.height;
        } else if (mode === "max" && config.max_height) {
            room = config.max_height;
        }
        return room === undefined || room >= this.minimumHeight(true);
    }

    /** Whether the card's height is set from outside: a fixed height, a limit, or rows set in the layout tab. */
    private held(): boolean {
        return heightStyle(this.config ?? {}, this.layout, this.minimumHeight()) !== "";
    }

    private measureSoon(): void {
        cancelAnimationFrame(this.frame ?? 0);
        this.frame = requestAnimationFrame(() => {
            this.fitHead();
            this.fillRows();
        });
    }

    /**
     * In a sections view whose rows are left automatic, the card takes the whole rows its content needs, or the half rows
     * with `row_step: half`, so the cards under it stay on the rows. The room left over is spread between the parts. A
     * card held to a height spreads its room the same way while it is less than a row, and from a row up keeps its parts
     * at the top with the room under them.
     */
    private fillRows(): void {
        const card = this.renderRoot.querySelector<HTMLElement>("ha-card");
        const content = card?.querySelector<HTMLElement>(":scope > .content");
        if (!card || !content || !card.clientWidth) {
            return;
        }
        // The parts' own heights, not where the last one ends, as the spread room pushes it down to the card's bottom.
        // Drawn sizes are unscaled, as the padding and border added to them are the layout's. A list that scrolls counts
        // for all of its content, and the chart for its own height, as it takes the spare room and gives way when held.
        const scale = drawnScale(card);
        const { share, reaches } = fitLegend(content.querySelector(".legend.inside"), content.querySelector(".bars"), scale);
        this.headroom = share;
        this.reaches = reaches;
        const parts = [...content.children] as HTMLElement[];
        const style = getComputedStyle(card);
        const needed =
            parts.reduce(
                (sum, part) =>
                    sum +
                    (part.classList.contains("list")
                        ? part.scrollHeight
                        : part.classList.contains("chart")
                          ? CHART_PART_HEIGHT
                          : part.getBoundingClientRect().height / scale),
                0,
            ) +
            GAP * (parts.length - 1) +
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
                    container-type: inline-size;
                    overflow: hidden;
                    /* Its own transition: all would slide every change in the rows filled. */
                    transition: none;
                    /* A card taller than its parts, on filled rows or held with less than a row to spare, spreads the
                       room between the parts under its head. Held with more, the parts stay at the top. */
                    display: flex;
                    flex-direction: column;
                }
                .content {
                    flex: 1 0 auto;
                    display: flex;
                    flex-direction: column;
                    gap: ${GAP}px;
                    padding: ${PADDING}px;
                    box-sizing: border-box;
                }
                /* Held lower than its parts, the card keeps all but the bill or the legend whole, and scrolls that. */
                .held .content {
                    flex: 1 1 auto;
                    min-height: 0;
                }
                .part {
                    flex: none;
                    margin-top: auto;
                }
                /* The head keeps its place when the period changes, as the switch and its arrows are pressed in turn. */
                .part:first-child,
                .part.periods,
                .part.earlier,
                .part.plain-label,
                .part.amount,
                .topped .part {
                    margin-top: 0;
                }
                /* With a chart, the spare room is the chart's, and the other parts keep their gaps. */
                .content:has(.chart) .part {
                    margin-top: 0;
                }
                .chart {
                    flex: 1 1 auto;
                    display: flex;
                    flex-direction: column;
                    /* Set, as a flex item's own least height is its content's, which would keep the bars from giving way. */
                    min-height: ${CHART_PART_HEIGHT - CHART_HEIGHT + CHART_LEAST_HEIGHT}px;
                }
                .chart > * {
                    flex: none;
                }
                /* A card held low scrolls its bill first, and only then draws its bars lower. */
                .held .list {
                    flex: 0 1000 auto;
                    min-height: ${LIST_HEIGHT}px;
                    overflow-y: auto;
                    scrollbar-width: thin;
                    /* Whether it scrolls or not, so the amounts don't move when it starts to. */
                    scrollbar-gutter: stable;
                    padding-inline-end: 8px;
                }
                button {
                    font: inherit;
                    color: inherit;
                    background: none;
                    border: 0;
                    padding: 0;
                    cursor: pointer;
                }
                button:disabled {
                    cursor: default;
                }
                button:focus-visible {
                    outline: 2px solid var(--primary-color);
                    outline-offset: 1px;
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
                .names b,
                .names span,
                .value small,
                .row-label,
                .line-name,
                .consumption,
                .plain-label {
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                .price {
                    font-size: 12px;
                    white-space: nowrap;
                    color: var(--secondary-text-color);
                }
                b {
                    font-weight: 500;
                    color: var(--primary-text-color);
                }
                .periods {
                    display: flex;
                    height: ${PERIODS_HEIGHT}px;
                    box-sizing: border-box;
                    border: 1px solid var(--divider-color);
                    border-radius: 14px;
                    overflow: hidden;
                }
                .periods button {
                    flex: 1 1 0;
                    min-width: 0;
                    font-size: 12px;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    color: var(--secondary-text-color);
                }
                .periods button.on {
                    color: var(--primary-color);
                    font-weight: 500;
                    background: color-mix(in srgb, var(--primary-color) 14%, transparent);
                }
                .periods button:focus-visible {
                    outline-offset: -2px;
                }
                .earlier {
                    display: flex;
                    align-items: center;
                    height: ${EARLIER_HEIGHT}px;
                    margin: 0 -6px;
                }
                .earlier button {
                    width: 36px;
                    height: 36px;
                    border-radius: 50%;
                    color: var(--secondary-text-color);
                }
                .earlier button:disabled {
                    opacity: 0.25;
                }
                /* A tap would leave it on. */
                @media (hover: hover) {
                    .periods button:not(.on):hover,
                    .earlier button:not(:disabled):hover {
                        color: var(--primary-text-color);
                    }
                }
                .label {
                    flex: 1;
                    min-width: 0;
                    text-align: center;
                    font-weight: 500;
                    line-height: 20px;
                    white-space: nowrap;
                }
                .label small {
                    display: block;
                    font-weight: 400;
                    font-size: 11px;
                    line-height: 14px;
                    color: var(--secondary-text-color);
                }
                .plain-label {
                    height: ${LABEL_HEIGHT}px;
                    line-height: ${LABEL_HEIGHT}px;
                    font-size: 12.5px;
                    color: var(--secondary-text-color);
                }
                .total-row {
                    display: flex;
                    align-items: baseline;
                    gap: 8px;
                }
                .total {
                    font-size: 34px;
                    font-weight: 700;
                    letter-spacing: -0.5px;
                    line-height: ${TOTAL_HEIGHT}px;
                    white-space: nowrap;
                }
                .fees {
                    min-width: 0;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    font-size: 12px;
                    font-weight: 400;
                    letter-spacing: normal;
                    color: var(--secondary-text-color);
                }
                .consumption {
                    height: ${CONSUMPTION_HEIGHT}px;
                    line-height: ${CONSUMPTION_HEIGHT}px;
                    font-size: 12.5px;
                    color: var(--secondary-text-color);
                }
                .sides {
                    height: ${SIDES_HEIGHT}px;
                    line-height: ${SIDES_HEIGHT}px;
                    font-size: 12.5px;
                    color: var(--secondary-text-color);
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                .estimate-line {
                    height: ${ESTIMATE_LINE_HEIGHT}px;
                    line-height: ${ESTIMATE_LINE_HEIGHT}px;
                    font-size: 12.5px;
                    color: var(--secondary-text-color);
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                .estimate-line b {
                    color: var(--primary-text-color);
                }
                .compact {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    height: ${COMPACT_HEIGHT}px;
                }
                .badge {
                    flex: none;
                    width: 36px;
                    height: 36px;
                    border-radius: 50%;
                    display: grid;
                    place-items: center;
                    --mdc-icon-size: 20px;
                    color: var(--state-icon-color, var(--secondary-text-color));
                    background: color-mix(in srgb, var(--primary-text-color) 8%, transparent);
                }
                .names {
                    flex: 1 1 auto;
                    min-width: 0;
                    display: flex;
                    flex-direction: column;
                    align-items: flex-start;
                    line-height: 20px;
                }
                .names b,
                .names span {
                    max-width: 100%;
                }
                .names span {
                    font-size: 12px;
                    color: var(--secondary-text-color);
                }
                .value {
                    /* Gives way before the name and the period do, down to the total and the average. */
                    flex: 0 9999 auto;
                    min-width: min-content;
                    text-align: right;
                    font-size: 22px;
                    font-weight: 700;
                    line-height: 24px;
                    white-space: nowrap;
                }
                .value small,
                .guess small {
                    display: block;
                    height: 16px;
                    font-size: 11px;
                    font-weight: 400;
                    line-height: 16px;
                    color: var(--secondary-text-color);
                }
                /* The price now wraps onto a second line, which isn't shown, when it doesn't fit beside the average. */
                .value small {
                    display: flex;
                    flex-wrap: wrap;
                    justify-content: flex-end;
                    column-gap: 3px;
                }
                .now::before {
                    content: "· ";
                }
                .now .unit {
                    display: none;
                }
                /* Without an average beside it, the price now stands alone and says its own unit. */
                .now.alone::before {
                    content: none;
                }
                .now.alone .unit {
                    display: inline;
                }
                .guess {
                    flex: none;
                    padding-right: 10px;
                    border-right: 1px solid var(--divider-color);
                    text-align: right;
                    font-size: 11px;
                    line-height: 24px;
                    color: var(--secondary-text-color);
                    white-space: nowrap;
                }
                .guess b {
                    font-size: 15px;
                    font-weight: 600;
                }
                .no-guess .guess,
                .brief,
                .brief-period .long {
                    display: none;
                }
                .brief-period .brief {
                    display: inline;
                }
                .estimate {
                    border-radius: 10px;
                    padding: 8px 10px;
                    font-size: 12.5px;
                    line-height: 18px;
                    background: color-mix(in srgb, var(--primary-text-color) 6%, transparent);
                }
                .row {
                    display: flex;
                    justify-content: space-between;
                    gap: 8px;
                    white-space: nowrap;
                }
                .row-label {
                    min-width: 0;
                    color: var(--secondary-text-color);
                }
                .progress {
                    height: 4px;
                    border-radius: 2px;
                    margin: 5px 0 3px;
                    overflow: hidden;
                    background: var(--divider-color);
                }
                .progress i {
                    display: block;
                    height: 100%;
                    background: var(--primary-color);
                }
                .change.worse {
                    color: var(--error-color, #db4437);
                }
                .change.better {
                    color: var(--success-color, #43a047);
                }
                .share {
                    position: relative;
                }
                .share .tip {
                    top: ${SHARE_HEIGHT + 4}px;
                }
                .share-bar {
                    display: flex;
                    height: ${SHARE_HEIGHT}px;
                    border-radius: 5px;
                    overflow: hidden;
                    background: var(--divider-color);
                }
                .share-bar i {
                    display: block;
                    height: 100%;
                }
                .share-bar.against {
                    height: ${AGAINST_HEIGHT - 3}px;
                    margin-top: 3px;
                    border-radius: 3px;
                }
                /* A legend is short, so the bars give way to it first, and it scrolls only when they are at their least. */
                .held .list.legend {
                    flex-shrink: 1;
                    min-height: ${LEGEND_HEIGHT}px;
                }
                .held .content:has(.list.legend) .chart {
                    flex-shrink: 1000;
                }
                .chart > .plot {
                    flex: 1 1 ${CHART_HEIGHT}px;
                    min-height: ${CHART_LEAST_HEIGHT}px;
                }
                .plot {
                    display: flex;
                }
                .bars {
                    position: relative;
                    flex: 1 1 0;
                    min-width: 0;
                    display: flex;
                    align-items: flex-end;
                    gap: 2px;
                    box-sizing: border-box;
                    border: 1px solid var(--plot-border);
                    border-radius: var(--plot-radius);
                    background: var(--plot-ground);
                }
                .bars.dense {
                    gap: 1px;
                }
                .grid {
                    position: absolute;
                    left: 0;
                    right: 0;
                    border-top: 1px solid var(--plot-grid);
                    pointer-events: none;
                }
                /* A long name gives way to its amount, and the bars' popup has it whole. */
                .bars .legend span {
                    min-width: 0;
                    max-width: 100%;
                    white-space: nowrap;
                }
                .bars .legend span span {
                    display: block;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                .legend span span {
                    margin-right: 0.3em;
                }
                .column {
                    flex: 1 1 0;
                    cursor: default;
                    min-width: 0;
                    height: 100%;
                    display: flex;
                    flex-direction: column-reverse;
                }
                .column i {
                    display: block;
                    flex: none;
                }
                /* Rounded with the plot's corners, which can't cut them, as its popup reaches over its edge. */
                .column.first > i:first-child {
                    border-bottom-left-radius: calc(var(--plot-radius) - 1px);
                }
                .column.last > i:first-child {
                    border-bottom-right-radius: calc(var(--plot-radius) - 1px);
                }
                button.column {
                    cursor: pointer;
                }
                .stack {
                    position: absolute;
                    left: 0;
                    right: 0;
                    display: flex;
                }
                .stack.up {
                    flex-direction: column-reverse;
                }
                .stack.down {
                    flex-direction: column;
                }
                .column .net {
                    position: absolute;
                    left: -1px;
                    right: -1px;
                    height: 2px;
                    margin-bottom: -1px;
                    border-radius: 1px;
                    background: var(--primary-text-color);
                }
                .grid.zero {
                    border-top-color: var(--secondary-text-color);
                }
                .plot:hover .column:hover {
                    filter: brightness(1.15);
                }
                .tip {
                    position: absolute;
                    top: 0;
                    z-index: 1;
                    display: flex;
                    flex-direction: column;
                    gap: 2px;
                    min-width: 110px;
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
                .tip > span > b {
                    color: var(--primary-text-color);
                }
                /* A name too long for the tip wraps under itself, not under its dot, and its amount stays on the right. */
                .tip > span > :first-child {
                    display: flex;
                    min-width: 0;
                    white-space: normal;
                }
                .tip > span > :first-child > .dot {
                    flex: none;
                    margin-top: 4px;
                }
                .tip > span > :last-child {
                    flex: none;
                }
                .tip .dot {
                    display: inline-block;
                    width: 7px;
                    height: 7px;
                    border-radius: 2px;
                    margin-inline-end: 5px;
                }
                /* The part under way is marked under the baseline, clear of its bar and in no bar's colour. */
                .column {
                    position: relative;
                }
                .column.current::after {
                    content: "";
                    position: absolute;
                    left: 0;
                    right: 0;
                    bottom: -3px;
                    height: 2px;
                    border-radius: 1px;
                    background: var(--primary-text-color);
                }
                .usage-line {
                    position: absolute;
                    left: 0;
                    bottom: 0;
                    width: 100%;
                    height: 100%;
                    overflow: visible;
                    pointer-events: none;
                }
                .usage-line polyline {
                    fill: none;
                    stroke: var(--utility-cost-usage-color, var(--primary-text-color));
                    /* See-through, so a busy line doesn't hide the bars under it. */
                    stroke-opacity: 0.8;
                    stroke-width: 1.5px;
                    stroke-linejoin: round;
                    stroke-linecap: round;
                    vector-effect: non-scaling-stroke;
                }
                .axis {
                    position: relative;
                    font-variant-numeric: tabular-nums;
                    /* The labels sit low in their row, clear of the mark under the part under way. */
                    box-sizing: border-box;
                    height: 18px;
                    padding-top: 5px;
                    line-height: 13px;
                    font-size: 10.5px;
                    color: var(--secondary-text-color);
                }
                /* Each label is centred under its own bar. */
                .axis span {
                    position: absolute;
                    transform: translateX(-50%);
                    white-space: nowrap;
                }
                .dot {
                    display: inline-block;
                    flex: none;
                    width: 10px;
                    height: 10px;
                    border-radius: 3px;
                    margin-right: 8px;
                }
                .element,
                .item,
                .sum {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 8px;
                    line-height: 20px;
                }
                .element span:last-child,
                .item span:last-child,
                .sum span:last-child {
                    flex: none;
                    font-variant-numeric: tabular-nums;
                    white-space: nowrap;
                }
                .line-name {
                    min-width: 0;
                }
                .element {
                    font-weight: 500;
                    padding: 6px 0 2px;
                }
                .element:first-child {
                    padding-top: 0;
                }
                .item {
                    padding: 2px 0 2px 18px;
                    color: var(--secondary-text-color);
                }
                .item.flat {
                    padding-left: 0;
                }
                .rule {
                    border-top: 1px solid var(--divider-color);
                    margin: 8px 0 4px;
                }
                .sum {
                    padding: 2px 0;
                }
                .sum.big {
                    font-weight: 700;
                    font-size: 15px;
                }
                .sum.small {
                    font-size: 12.5px;
                    color: var(--secondary-text-color);
                }
                .legend {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 4px 14px;
                    font-size: 12px;
                    line-height: 20px;
                    color: var(--secondary-text-color);
                }
                .legend span {
                    display: inline-flex;
                    align-items: center;
                }
                .message {
                    color: var(--secondary-text-color);
                }
                /* At a card narrower than about 350 px, by its width inside its border. */
                @container (max-width: 346px) {
                    .total {
                        font-size: 28px;
                    }
                    .price-label {
                        display: none;
                    }
                }
                /* At a card narrower than 300 px, the one-row head is on two lines: the name and the period, then the total. */
                @container (max-width: 266px) {
                    .compact {
                        flex-wrap: wrap;
                        gap: 0 8px;
                        height: ${COMPACT_NARROW_HEIGHT}px;
                    }
                    .badge,
                    .guess {
                        display: none;
                    }
                    .names {
                        flex: 1 0 100%;
                        flex-direction: row;
                        align-items: baseline;
                        justify-content: space-between;
                        gap: 8px;
                    }
                    /* A long name and a long period share the line, each cut short by its share. */
                    .names b,
                    .names span {
                        min-width: 0;
                    }
                    .value {
                        flex: 1 0 100%;
                        text-align: left;
                    }
                    /* The brief name is whole, and the site's name is cut short for it. */
                    .brief-period .period {
                        flex: none;
                    }
                    .value small {
                        justify-content: space-between;
                    }
                    .now::before {
                        content: none;
                    }
                    .now .unit {
                        display: inline;
                    }
                }
            `,
        ];
    }
}

const px = (value: string) => Number.parseFloat(value) || 0;

interface CardRegistration {
    type: string;
    name: string;
    description: string;
    documentationURL?: string;
    preview?: boolean;
}

if (!customElements.get("utility-cost-card")) {
    console.info(
        `%c  UTILITY-COST-CARD \n%c  ${CARD_VERSION}    `,
        "color: lightblue; font-weight: bold; background: black",
        "color: white; font-weight: bold; background: dimgray",
    );

    const registry = window as unknown as { customCards?: CardRegistration[] };
    registry.customCards = registry.customCards ?? [];
    registry.customCards.push({
        type: "utility-cost-card",
        name: translate(browserLanguage(), "common.name"),
        description: translate(browserLanguage(), "common.description"),
        documentationURL: "https://github.com/jesmak/utility_cost_tracker#utility-cost-card",
        preview: true,
    });
    customElements.define("utility-cost-card", UtilityCostCard);
}

declare global {
    interface HTMLElementTagNameMap {
        "utility-cost-card": UtilityCostCard;
    }
}
