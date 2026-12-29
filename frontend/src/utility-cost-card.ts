/**
 * A dashboard card for one site of the Utility cost tracker integration: what a period has cost, an estimate for the
 * whole of it, each part's share, a chart of the period in parts, and the bill in its elements and items.
 *
 * The whole card has every part, each switched on or off in the editor. The compact layout is a head of two lines with a
 * chart, and the line one row that opens the whole card. The current period comes from the integration's own command,
 * earlier ones and the chart from the long-term statistics the integration writes.
 */
import { css, html, nothing } from "lit";
import type { CSSResultGroup, PropertyValues, TemplateResult } from "lit";
import { state } from "lit/decorators.js";

import { CARD_VERSION, DOMAIN, PERIOD_ICONS, PRICES_MS, RATE_DAYS, REFRESH_MS } from "./const";
import { REMOVED, averagePrice, defaultPositive, listed, sells, shown } from "./cost";
import type { Options, Segment, Shown } from "./cost";
import { StatisticsCache, changesWithinHour, loadView } from "./data";
import type { Column, View } from "./data";
import "./editor";
import { ScrollFade } from "./fade";
import { numberFormat } from "./format";
import type { HomeAssistant } from "./hass";
import { filledHeights, listHeight } from "./list-size";
import { browserLanguage, translate } from "./localize/localize";
import { nothingToShow, segments } from "./look";
import { LEGEND_SHARE, NUMBER_GAP, NUMBER_HEIGHT, PLOT_SIDE, alongBars, numbersRoom } from "./plot";
import { PARTS, PERIODS, clock, hourOf, periodStart, shift, weekNumber } from "./periods";
import type { Period } from "./periods";
import type { PriceRows } from "./prices";
import { decimals, niceUp, twoSided } from "./scale";
import { SiteCard, firstSite } from "./site-card";
import { CHART_ROWS, ESTIMATE, LIST_LEAST, chartHeight, costHeight, defaultCostRows, rowsFor, tightened } from "./size";
import { cardStyles } from "./styles";
import { COST_LAYOUTS, LINES, SOFT_MAXES, TAX_MODES, shows } from "./types";
import type { Site, UtilityCostCardConfig } from "./types";
import "./utility-price-card";

const HOUR_MS = 3_600_000;
/** A chart with more bars than this has a narrower gap between them. */
const DENSE_FROM = 40;

/** A bar's length in hours, a month's as the average, which is close enough for a soft max. */
const BAR_HOURS = { hour: 1, day: 24, month: 730 } as const;

/** A missing amount, which holds the place of one. */
const DASH = "–";

const total = (segments: Segment[]) => segments.reduce((sum, segment) => sum + segment.value, 0);

export class UtilityCostCard extends SiteCard<UtilityCostCardConfig> {
    @state() private view?: View;
    /** The site's known prices, which tell whether an hour has parts and divide one into them. */
    private known: PriceRows["known"] = [];
    private pricesAsked = 0;
    /** The period picked in the card, until the page is loaded again. */
    @state() private picked?: Period;
    /** How many periods back from the current one. */
    @state() private offset = 0;
    /** The half of the share bar the pointer is over, which its numbers are shown under. */
    @state() private sharing?: "left" | "right";
    /** The bar the popup is on, by its place from the left, and whether a touch opened it. */
    @state() private hovered?: { index: number; touch: boolean };
    /** The height of the bill, or of the legend in its place, with nothing of it hidden. */
    @state() private listed = 0;
    /** Whether the latest press was a finger's, as not every browser tells it of a click. */
    private touching = false;

    private readonly statistics = new StatisticsCache();
    private timer?: number;

    constructor() {
        super();
        new ScrollFade(this, () => this.renderRoot.querySelectorAll<HTMLElement>(".look-scroll"));
    }

    public static getConfigElement(): HTMLElement {
        return document.createElement("utility-cost-card-editor");
    }

    public static getStubConfig(hass?: HomeAssistant): Promise<Record<string, unknown>> {
        return firstSite(hass);
    }

    public setConfig(config: UtilityCostCardConfig): void {
        if (!config) {
            this.fail("invalid_configuration");
        }
        const list = this.hasList(config);
        this.checkShared(config, COST_LAYOUTS, [], rowsFor(costHeight(config, false, list, "least") + (list ? LIST_LEAST : 0)));
        if (config.period != null && !PERIODS.includes(config.period)) {
            this.fail("invalid_period");
        }
        if (config.tax != null && !TAX_MODES.includes(config.tax)) {
            this.fail("invalid_tax");
        }
        if (config.lines != null && !LINES.includes(config.lines)) {
            this.fail("invalid_lines");
        }
        if (SOFT_MAXES.some((key) => config[key] != null && !(Number.isFinite(config[key]) && config[key]! > 0))) {
            this.fail("invalid_soft_max");
        }
        if (config.site !== this.config?.site) {
            this.site = undefined;
            this.view = undefined;
            this.failed = undefined;
            this.picked = undefined;
            this.offset = 0;
            this.known = [];
            this.pricesAsked = 0;
            this.statistics.clear();
        }
        // YAML reads a title such as 2026 as a number.
        this.config = config.title == null ? config : { ...config, title: String(config.title) };
    }

    public connectedCallback(): void {
        super.connectedCallback();
        this.timer = window.setInterval(() => void this.read(), REFRESH_MS);
    }

    public disconnectedCallback(): void {
        super.disconnectedCallback();
        window.clearInterval(this.timer);
        this.hovered = undefined;
    }

    protected willUpdate(changed: PropertyValues): void {
        if (changed.has("config") || changed.has("picked") || changed.has("offset") || (changed.has("hass") && !changed.get("hass"))) {
            void this.read();
        }
    }

    protected adopt(other: this): void {
        this.site = other.site;
        this.view = other.view;
        this.known = other.known;
        this.pricesAsked = other.pricesAsked;
    }

    protected touchedElsewhere(): void {
        this.hovered = undefined;
    }

    // ---- Height ----

    /** Whether the card ends in a part as long as the site makes it: the bill, or the legend without a chart to be in. */
    private hasList(config = this.config): boolean {
        const legend = shows(config, "show_legend") && shows(config, "show_share") && !shows(config, "show_chart");
        return shows(config, "show_bill") || legend;
    }

    /** Whether the bill has two sides, costs and income, which give the head a line and the share bar a second bar. */
    private twoSided(): boolean {
        const hidden = this.config?.hidden_elements ?? [];
        const left = this.site?.elements.filter((element) => !hidden.includes(element.id)) ?? [];
        return left.some((element) => element.income) && left.some((element) => !element.income);
    }

    /** The card's height on whole rows, and the list's when it is longer than its most and scrolls. */
    private heights(): { card: number; list?: number } {
        const config = this.config ?? ({} as UtilityCostCardConfig);
        const list = this.hasList();
        const heights = filledHeights(costHeight(config, this.twoSided(), list), list ? this.listed : 0, listHeight(config));
        // A bill over its most may still fit in what the whole rows leave over, and the rest of that is the chart's.
        return heights.list !== undefined && heights.list >= this.listed ? { card: heights.card } : heights;
    }

    protected ownHeight(): number {
        return this.heights().card;
    }

    protected leastHeight(): number {
        const list = this.hasList();
        return costHeight(this.config ?? ({} as UtilityCostCardConfig), this.twoSided(), list, "least") + (list ? LIST_LEAST : 0);
    }

    /** The bars and the bill's amounts need about a phone's width. The compact head alone fits in half of it. */
    protected leastColumns(): number {
        return this.config?.layout === "compact" && !shows(this.config, "show_chart") ? 6 : 12;
    }

    private listStyle(): string | typeof nothing {
        const height = this.held() ? undefined : this.heights().list;
        return height === undefined ? nothing : `height: ${height}px`;
    }

    /** The height the list has before it scrolls. */
    private listRoom(): number {
        if (!this.held()) {
            return this.heights().list ?? Infinity;
        }
        const card = this.renderRoot.querySelector<HTMLElement>("ha-card")?.offsetHeight ?? 0;
        return Math.max(card - costHeight(this.config ?? ({} as UtilityCostCardConfig), this.twoSided(), true), LIST_LEAST);
    }

    protected measure(): void {
        super.measure();
        const lines = this.renderRoot.querySelector<HTMLElement>(".list > .lines");
        // Measured with its whole spacing, or the two would take turns.
        lines?.style.removeProperty("--tight");
        this.listed = lines?.offsetHeight ?? 0;
        // A legend of one line is lower than the least a list keeps in view.
        lines?.parentElement?.style.setProperty("--listed", `${this.listed}px`);
        const count = lines?.querySelectorAll(".element, .item, .sum").length;
        if (lines && count) {
            const tight = tightened(this.listed, this.listRoom(), count);
            if (tight) {
                lines.style.setProperty("--tight", `${tight}px`);
            }
        }
        const list = this.hasList();
        const rest = costHeight(this.config ?? ({} as UtilityCostCardConfig), this.twoSided(), list);
        this.spread(rest + (list ? this.listed : 0), lines, count);
    }

    // ---- Data ----

    /** Reads the site, and the period shown with what the options need of its history. */
    protected async read(): Promise<void> {
        const hass = this.hass;
        const entry = this.config?.site;
        if (!hass?.callWS || !entry || !this.isConnected) {
            return;
        }
        const read = ++this.reads;
        try {
            const site = await hass.callWS<Site>({ type: `${DOMAIN}/site`, entry_id: entry });
            if (site.periods.hour && Date.now() - this.pricesAsked >= PRICES_MS) {
                this.known = await this.prices(hass, entry);
            }
            const period = this.periodOf(site);
            const wants = {
                chart: shows(this.config, "show_chart"),
                previous: shows(this.config, "show_estimate"),
                line: shows(this.config, "show_usage"),
            };
            const view = period
                ? await loadView(hass, this.statistics, site, entry, period, this.offset, Date.now(), wants, this.known)
                : undefined;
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

    /** The known prices. Without them the card has no hours, and the rest of it works. */
    private async prices(hass: HomeAssistant, entry: string): Promise<PriceRows["known"]> {
        try {
            const rows = await hass.callWS!<Partial<PriceRows>>({ type: `${DOMAIN}/prices`, entry_id: entry });
            this.pricesAsked = Date.now();
            return rows.known ?? [];
        } catch {
            return this.known;
        }
    }

    /** The periods the card offers, shortest first: those the site follows, an hour only when its prices change within it. */
    private followed(site: Site): Period[] {
        return PERIODS.filter((period) => site.periods[period] && (period !== "hour" || changesWithinHour(this.known)));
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
        this.hovered = undefined;
    }

    private step(by: number): void {
        this.offset += by;
        this.hovered = undefined;
    }

    // ---- The layouts ----

    protected render(): TemplateResult | typeof nothing {
        if (!this.hass || !this.config) {
            return nothing;
        }
        const site = this.site;
        const view = site && this.view;
        const bill = view && shown(site, view.ledger, view.period, this.options());
        const layout = this.config.layout ?? "full";
        return this.card(
            layout === "line"
                ? this.row(site, view, bill)
                : layout === "compact"
                  ? this.compact(site, view, bill)
                  : this.full(site, view, bill),
            this.trouble("unavailable"),
        );
    }

    private full(site?: Site, view?: View, bill?: Shown): TemplateResult {
        const config = this.config!;
        const price = site ? this.priceNow(site) : null;
        const said = price == null || !site ? DASH : this.price(site, price);
        const [before, after] = this.text(site && sells(site) ? "card.sale" : "card.now").split("{price}");
        const followed = site ? this.followed(site) : [];
        return html`${this.head(
            shows(config, "show_price")
                ? html`<span class="now"
                      >${before}${this.tappable(site && !sells(site) ? this.sensor("site_price") : undefined, html`<b>${said}</b>`)}${after}</span
                  >`
                : nothing,
        )}
        ${
            shows(config, "show_periods")
                ? segments(
                      followed.map((value) => ({ value, name: this.text(`periods.${value}`), icon: PERIOD_ICONS[value] })),
                      site && this.periodOf(site),
                      (period) => this.pick(period),
                  )
                : nothing
        }
        ${this.amounts(site, view, bill)} ${shows(config, "show_estimate") ? this.estimate(site, view, bill) : nothing}
        ${this.below(site, view, bill)}`;
    }

    /** The share bar, the chart and the list, which the whole card and the compact one both end in. */
    private below(site?: Site, view?: View, bill?: Shown): TemplateResult {
        const config = this.config!;
        const charted = shows(config, "show_chart");
        const entries = !shows(config, "show_bill") && shows(config, "show_legend") && site && bill ? this.legend(site, bill) : nothing;
        return html`${shows(config, "show_share") ? this.share(bill) : nothing} ${charted ? this.chart(site, view, entries) : nothing}
        ${
            shows(config, "show_bill")
                ? site && bill
                    ? this.bill(site, bill)
                    : nothing
                : entries !== nothing && !charted
                  ? html`<div class="look-scroll list" style=${this.listStyle()}><div class="lines legend">${entries}</div></div>`
                  : nothing
        }`;
    }

    /** The period between the arrows to the ones before and after it, its total and what was consumed. */
    private amounts(site?: Site, view?: View, bill?: Shown): TemplateResult {
        const config = this.config!;
        const [label, detail] = view ? this.label(view) : [DASH, ""];
        const arrow = (by: number, icon: string, key: string, possible: boolean | undefined) =>
            shows(config, "show_earlier")
                ? html`<button
                      type="button"
                      class="arrow"
                      ?disabled=${!possible}
                      title=${this.text(key)}
                      aria-label=${this.text(key)}
                      @click=${() => this.step(by)}
                  >
                      <ha-icon .icon=${icon}></ha-icon>
                  </button>`
                : nothing;
        const fees = bill ? this.fees(bill) : undefined;
        return html`<div class="amounts">
            ${arrow(-1, "mdi:chevron-left", "card.earlier", view?.earlier)}
            <div class="amount">
                <div class="period">${label}${detail ? html`<span>${detail}</span>` : nothing}</div>
                <div>
                    ${this.tappable(view && this.sensor(`site_total_${view.period}`), bill ? this.money(bill.total) : DASH, "big total", fees)}
                </div>
                ${
                    shows(config, "show_consumption")
                        ? html`<div class="facts">
                              ${site && view && bill ? this.consumption(site, view, bill) : DASH}${fees ? html`<span class="fees"> · ${fees}</span>` : nothing}
                          </div>`
                        : nothing
                }
                ${this.twoSided() ? html`<div class="facts sides">${bill ? this.sides(bill) : nothing}</div>` : nothing}
            </div>
            ${arrow(1, "mdi:chevron-right", "card.later", view && !view.current)}
        </div>`;
    }

    private used(site: Site, view: View): string {
        return this.quantity(site, view.ledger.consumption);
    }

    private quantity(site: Site, used: number): string {
        return `${this.number(used, used < 10 ? 2 : 1)}${site.unit ? ` ${site.unit}` : ""}`;
    }

    private consumption(site: Site, view: View, bill: Shown): TemplateResult {
        const paid = averagePrice(site, bill, view.ledger.consumption);
        return html`${sells(site) ? `${this.text("card.sold")} ` : nothing}${this.tappable(site.meter?.entity, html`<b>${this.used(site, view)}</b>`)}${
            paid === undefined
                ? nothing
                : html` · ${this.text("card.average_short").replace("{price}", "")}<b>${this.price(site, paid)}</b>`
        }`;
    }

    /** The two sides of a bill that has both, the side that counts up first, positive and with tax unless it is left out. */
    private sides(bill: Shown): string {
        const [up, down] = this.options().positive === "costs" ? ["card.costs", "card.income"] : ["card.income", "card.costs"];
        return [
            this.text(up).replace("{amount}", this.money(total(bill.segments))),
            this.text(down).replace("{amount}", this.money(total(bill.against))),
        ].join(" · ");
    }

    private compact(site?: Site, view?: View, bill?: Shown): TemplateResult {
        const config = this.config!;
        const guess = site && view && bill && shows(config, "show_estimate") ? this.estimated(site, view, bill) : undefined;
        const [before, after] = this.text("card.estimate_short").split("{amount}");
        return html`${this.head(
                this.tappable(
                    view && this.sensor(`site_total_${view.period}`),
                    bill ? this.money(bill.total) : DASH,
                    "big total",
                    bill ? this.fees(bill) : undefined,
                ),
            )}
            <div class="look-sub">
                ${view ? this.label(view)[0] : DASH}${
                    site && view && shows(config, "show_consumption")
                        ? html` · ${this.tappable(site.meter?.entity, html`<b>${this.used(site, view)}</b>`)}`
                        : nothing
                }${guess ? html` · ${before}<b>${this.money(guess.total)}</b>${after}` : nothing}
            </div>
            ${this.below(site, view, bill)}`;
    }

    private row(site?: Site, view?: View, bill?: Shown): TemplateResult {
        const config = this.config!;
        if (!site || !view || !bill) {
            return this.line(DASH, []);
        }
        const guess = shows(config, "show_estimate") ? this.estimated(site, view, bill) : undefined;
        return this.line(this.money(bill.total), [
            { long: this.label(view, true)[0] },
            ...(shows(config, "show_consumption")
                ? [{ long: this.used(site, view), short: this.used(site, view), icon: "mdi:gauge", minor: true }]
                : []),
            ...(guess
                ? [
                      {
                          long: this.text("card.estimate_short").replace("{amount}", this.money(guess.total)),
                          short: this.money(guess.total),
                          icon: "mdi:finance",
                      },
                  ]
                : []),
        ]);
    }

    // ---- The parts ----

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

    /** When the period under way gets its estimate, as the card says it, while the site's history is too short for one. */
    private estimateFrom(view: View): string | undefined {
        if (view.estimateFrom === undefined) {
            return undefined;
        }
        // Told by the date alone. A day's and a year's come at the hour the history began, so they are told by the next
        // day, which is never too early.
        const day = periodStart("day", view.estimateFrom, this.zone());
        const at = day < view.estimateFrom ? shift("day", day, 1, this.zone()) : day;
        const thisYear = this.format(at, { year: "numeric" }) === this.format(Date.now(), { year: "numeric" });
        const options: Intl.DateTimeFormatOptions = { day: "numeric", month: "numeric", ...(thisYear ? {} : { year: "numeric" }) };
        return this.text("card.estimate_from").replace("{date}", this.format(at, options));
    }

    /**
     * What the period's total holds in fixed fees, as the card says it, or undefined when it holds none. The chart's bars
     * leave out a fee whose period is longer than a bar's, so this tells the total and the bars apart.
     */
    private fees(bill: Shown): string | undefined {
        const fees = bill.elements
            .flatMap((element) => element.items)
            .filter((item) => item.item.kind === "fixed_fee")
            .reduce((sum, item) => sum + item.value, 0);
        return Math.abs(fees) > 0.005 ? this.text("card.includes_fees").replace("{amount}", this.money(fees)) : undefined;
    }

    /** The whole period's estimate, when this is the current period and the history has what its rest is counted from. */
    private estimated(site: Site, view: View, bill: Shown): { rest: number; total: number } | undefined {
        if (!view.rest) {
            return undefined;
        }
        const rest = shown(site, view.rest, view.period, this.options()).total;
        return { rest, total: bill.total + rest };
    }

    /**
     * The period under way: its estimate with how much of it has been spent against how much of the period has passed, and
     * the period before, at the same point and whole. An earlier one is compared with the period before it. What there is
     * none of is a dash, so the box is always as high.
     */
    private estimate(site?: Site, view?: View, bill?: Shown): TemplateResult {
        return html`<div class="estimate">
            ${site && view && bill && !view.current ? this.comparison(site, view, bill) : this.prospect(site, view, bill)}
        </div>`;
    }

    /** A line of the box, with how the period shown differs from its figure. */
    private compared(label: string, value: string | undefined, change?: TemplateResult, title?: string): TemplateResult {
        return html`<div class="row" title=${title ?? label}>
            <span class="row-label">${label}</span
            ><span class="row-value">${value ?? DASH}${value !== undefined && change ? html` ${change}` : nothing}</span>
        </div>`;
    }

    /** A bar filled up to one share of its width, with a mark at another. */
    private progress(filled: number, mark: number | undefined, title?: string): TemplateResult {
        return html`<div class="progress" title=${title ?? nothing}>
            <div><i style="width: ${filled * 100}%"></i></div>
            ${mark === undefined ? nothing : html`<u style="left: ${mark * 100}%"></u>`}
        </div>`;
    }

    private prospect(site?: Site, view?: View, bill?: Shown): TemplateResult {
        const period = view?.period ?? this.config?.period ?? "month";
        const of = (ledger: View["previous"]) =>
            site && view && ledger ? shown(site, ledger, view.period, this.options()).total : undefined;
        const guess = site && view && bill ? this.estimated(site, view, bill) : undefined;
        const previous = of(view?.previous);
        const same = of(view?.previousSame);
        const money = (value: number | undefined) => (value === undefined ? undefined : this.money(value));
        const spent = guess && bill && guess.total > 0 ? Math.min(Math.max(bill.total / guess.total, 0), 1) : 0;
        const basis =
            guess && view
                ? `${view.rated ? this.text("card.rest_rate").replace("{days}", String(RATE_DAYS)) : this.text("card.rest")}, ${this.money(guess.rest)}`
                : undefined;
        const told =
            guess &&
            this.text("card.progress")
                .replace("{spent}", this.number(spent * 100, 0))
                .replace("{elapsed}", this.number(view!.elapsed * 100, 0));
        return html`${this.compared((view && this.estimateFrom(view)) ?? this.text(`estimate.${period}`), money(guess?.total), undefined, basis)}
        ${this.progress(spent, guess && view!.elapsed, told)}
        ${this.compared(this.text(`same.${period}`), money(same), same === undefined || !bill ? undefined : this.change(bill.total, same))}
        ${this.compared(this.text(`whole.${period}`), money(previous))}`;
    }

    /** An earlier period against the one before it: the cost, with both on one bar, the consumption and the average price. */
    private comparison(site: Site, view: View, bill: Shown): TemplateResult {
        const before = view.previous && shown(site, view.previous, view.period, this.options());
        const used = view.previous?.consumption;
        const paid = before && used !== undefined ? averagePrice(site, before, used) : undefined;
        const now = averagePrice(site, bill, view.ledger.consumption);
        const most = Math.max(bill.total, before?.total ?? 0);
        const share = (value: number) => (most > 0 ? Math.max(value / most, 0) : 0);
        const label = this.text(`previous.${view.period}`);
        return html`${this.compared(label, before && this.money(before.total), before && this.change(bill.total, before.total))}
        ${this.progress(before ? share(bill.total) : 0, before && share(before.total), before && `${label} ${this.money(before.total)}`)}
        ${this.compared(
            this.text(sells(site) ? "card.previous_sold" : "card.previous_used"),
            used === undefined ? undefined : this.quantity(site, used),
            used === undefined ? undefined : this.change(view.ledger.consumption, used),
        )}
        ${this.compared(
            this.text("card.previous_price"),
            paid === undefined ? undefined : this.price(site, paid),
            paid === undefined || now === undefined ? undefined : this.change(now, paid),
        )}`;
    }

    /**
     * How much more or less `value` is than `against`, in percent of the amount `against` is, as either can be under zero
     * when income counts. More is worse when costs count up, and better when income does. Nothing has no percentage.
     */
    private change(value: number, against: number): TemplateResult {
        const percent = ((value - against) / Math.abs(against)) * 100;
        if (against === 0 && value !== 0) {
            return html`<span class="change">${DASH}</span>`;
        }
        if (!Number.isFinite(percent) || Math.abs(percent) < 0.5) {
            return html`<span class="change">${this.text("card.no_change")}</span>`;
        }
        const worse = percent > 0 === (this.options().positive === "costs");
        return html`<span class="change ${worse ? "worse" : "better"}"
            >${percent > 0 ? "▲" : "▼"} ${this.number(Math.abs(percent), 0)} %</span
        >`;
    }

    private stripes(segments: Segment[], whole: number, along: "width" | "height"): TemplateResult[] {
        return segments
            .filter((segment) => segment.value > 0)
            .map((segment) => html`<i style="${along}: ${(segment.value / whole) * 100}%; background: ${segment.color}"></i>`);
    }

    private share(bill?: Shown): TemplateResult {
        const segments = (bill?.segments ?? []).filter((segment) => segment.value > 0);
        const against = (bill?.against ?? []).filter((segment) => segment.value > 0);
        // The other side on the same scale under it, so it shows how much of the first it covers.
        const whole = Math.max(total(segments), total(against)) || 1;
        const shares = total(segments) || 1;
        const side = (event: PointerEvent) => {
            if (event.pointerType === "touch") {
                return;
            }
            const bar = (event.currentTarget as HTMLElement).getBoundingClientRect();
            this.sharing = event.clientX - bar.left < bar.width / 2 ? "left" : "right";
        };
        return html`<div class="share" @pointermove=${side} @pointerleave=${() => (this.sharing = undefined)}>
            <div class="share-bar" role="img" aria-label=${this.text("card.share")}>${this.stripes(segments, whole, "width")}</div>
            ${
                this.twoSided()
                    ? html`<div class="share-bar against" aria-hidden="true">${this.stripes(against, whole, "width")}</div>`
                    : nothing
            }
            ${
                this.sharing && bill
                    ? html`<div class="look-tip tip" style="${this.sharing}: 0" aria-hidden="true">
                          ${segments.map((segment) =>
                              this.entry(segment, `${this.money(segment.value)} · ${this.number((segment.value / shares) * 100, 0)} %`),
                          )}
                          ${against.map((segment) => this.entry(segment, this.money(-segment.value)))}
                          <span class="rule"><span>${this.text("card.total")}</span><b>${this.money(bill.total)}</b></span>
                      </div>`
                    : nothing
            }
        </div>`;
    }

    /** A line of a popup, with the colour it tells of. */
    private entry(segment: Segment, value: string): TemplateResult {
        return html`<span
            ><span><i class="dot" style="background: ${segment.color}"></i>${segment.name}</span><span>${value}</span></span
        >`;
    }

    /** The chart's frame with nothing in it, while the site is read or for a period there is no finer history of. */
    private empty(text?: string): TemplateResult {
        return html`<div class="chart" style="flex-basis: ${this.chartBasis()}px">
            <div class="frame">
                <div class="look-plot bars">
                    ${text ? nothingToShow("mdi:chart-line", text, { middle: true, beside: this.low }) : nothing}
                </div>
            </div>
            <div class="axis"></div>
        </div>`;
    }

    private chartBasis(): number {
        const config = this.config!;
        return chartHeight(config.chart_rows ?? defaultCostRows(config));
    }

    /** The bars and the line, with the legend's entries over them. */
    private chart(site: Site | undefined, view: View | undefined, entries: TemplateResult | typeof nothing): TemplateResult {
        if (!site || !view) {
            return this.empty();
        }
        if (!view.columns) {
            return this.empty(this.text("card.no_parts"));
        }
        // An hour is in the parts its prices come in, which hold what an hour does and open nothing.
        const part = PARTS[view.period];
        const options = this.options();
        const columns = view.columns.map((column) => ({ column, bill: shown(site, column.ledger, part ?? "hour", options) }));
        // With something after it, a part the history began in the middle of can be left out, as it looks like a low one.
        const leftOut = (column: Column) => Boolean(column.partial && !column.current && !shows(this.config, "show_partial"));
        const drawn = columns.filter(({ column }) => !leftOut(column));
        const top = Math.max(...drawn.map((column) => total(column.bill.segments)), 0);
        // The other side goes down from zero, as income does under costs.
        const bottom = Math.max(...drawn.map((column) => total(column.bill.against)), 0);
        // A chart whose tallest bar is under five cents is read in tenths of a cent, as it would otherwise show zeros.
        const tallest = Math.max(top, bottom);
        const digits = tallest > 0 && tallest < 0.05 ? 3 : 2;
        // The line is drawn by what was consumed per hour, so stretches of different lengths share a scale.
        const from = view.columns.find(leftOut)?.end ?? 0;
        const rates = (view.line ?? [])
            .filter((point) => point.end > point.start && point.start >= from)
            .map((point) => ({ at: (point.start + point.end) / 2, rate: (point.amount * HOUR_MS) / (point.end - point.start) }));
        const most = Math.max(...rates.map((point) => point.rate), 0);
        // A bar opens its own period, where the card offers it and the period switch is there as the way back.
        const opens = part !== undefined && this.followed(site).includes(part) && shows(this.config, "show_periods");
        const hovered = this.hovered && columns[this.hovered.index];
        // Both scales have the same steps, so one set of lines across the chart serves the bars and the line. The line's
        // starts at zero, so it has only the steps over it. A soft max is a floor for a scale, so small amounts look
        // small. Both are per hour, and the cost's is counted for a bar's hours.
        const hours = part ? BAR_HOURS[part] : (columns[0].column.end - columns[0].column.start) / HOUR_MS;
        const costFloor = (this.config?.cost_soft_max ?? 0) * hours;
        const rateFloor = this.config?.consumption_soft_max ?? 0;
        const cost = twoSided(Math.max(top, costFloor), bottom);
        const above = cost.steps - cost.below;
        const rate = { step: niceUp(Math.max(most, rateFloor) / Math.max(above, 1)) };
        // Under the legend the scales end as far over the bars and the line as it needs, if not at a step further up already.
        const reach = Math.max(cost.step ? top / cost.step : 0, rate.step ? most / rate.step : 0);
        const headroom = entries === nothing ? 0 : this.headroom;
        const steps = Math.max(cost.steps, (reach + cost.below) / (1 - Math.min(headroom, LEGEND_SHARE)));
        const highest = Math.floor(steps + 1e-9) - cost.below;
        // In steps from zero, the highest first. The lowest is the chart's bottom edge, which has a line of its own.
        const ticks = Array.from({ length: highest + cost.below }, (_, index) => highest - index);
        const at = (tick: number) => ((tick + cost.below) / steps) * 100;
        const costTop = cost.step * steps || 1;
        const rateTop = rate.step * (steps - cost.below) || 1;
        const zero = at(0);
        const currency =
            numberFormat(this.language(), { style: "currency", currency: site.currency })
                .formatToParts(0)
                .find((piece) => piece.type === "currency")?.value ?? site.currency;
        // Zero goes without saying, the first number says the unit, and the consumption has no steps under zero.
        const numbers = (step: number, unit: string, kind: string) =>
            step
                ? [...ticks, ...(kind === "cost" && cost.below ? [-cost.below] : [])]
                      .filter((tick) => (kind === "cost" ? tick !== 0 : tick > 0))
                      // One under the legend is left out, and the unit is said by the next.
                      .filter((tick) => 100 - at(tick) >= headroom * 100 || (kind === "cost" && !this.covered))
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
                ${shown.map(({ tick, text }) => html`<span class="look-plate" style="top: ${`min(${100 - at(tick)}%, 100% - ${NUMBER_HEIGHT + 2 * NUMBER_GAP}px)`}">${text}</span>`)}
            </div>`;
        const dense = columns.length > DENSE_FROM;
        const gap = dense ? 1 : 2;
        return html`<div class="chart" style="flex-basis: ${this.chartBasis()}px">
            <div class="frame">
                <div
                    class="look-plot bars ${dense ? "dense" : ""}"
                    role="group"
                    aria-label=${this.text("card.chart")}
                    @pointerdown=${(event: PointerEvent) => (this.touching = event.pointerType === "touch")}
                    @pointermove=${(event: PointerEvent) => this.hover(event, columns.length)}
                    @pointerleave=${(event: PointerEvent) => {
                        // A finger lifted leaves the popup to be read, until a touch elsewhere.
                        if (event.pointerType !== "touch") {
                            this.hovered = undefined;
                        }
                    }}
                >
                    ${ticks.filter((tick) => at(tick) > 0.01 && at(tick) < 99.99).map((tick) => html`<i class="grid ${tick === 0 ? "zero" : ""}" style="bottom: ${at(tick)}%"></i>`)}
                    ${columns.map(({ column, bill: columnBill }, index) => {
                        const label = `${this.columnLabel(part, column)} ${this.money(columnBill.total, digits)}`;
                        const state = `${column.current ? "current" : ""} ${this.hovered?.index === index ? "lit" : ""}`;
                        const bars =
                            column.future || leftOut(column)
                                ? nothing
                                : cost.below
                                  ? this.stacks(columnBill, costTop, zero)
                                  : this.stripes(columnBill.segments, costTop, "height");
                        return opens && !column.future
                            ? html`<button
                                  type="button"
                                  class="column ${state}"
                                  aria-label=${label}
                                  @click=${() => this.press(index, () => this.open(part, column.start))}
                              >
                                  ${bars}
                              </button>`
                            : html`<div class="column ${state}" role="img" aria-label=${label} @click=${() => this.press(index)}>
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
                    ${entries === nothing ? nothing : html`<div class="look-plate look-legend">${entries}</div>`}
                </div>
                ${hovered ? this.tip(site, part, hovered.column, hovered.bill, digits, this.hovered!.index / columns.length, opens) : nothing}
            </div>
            <div class="axis">
                ${this.axis(view).map((entry) => {
                    // The bars' gaps are between them only, so a bar's middle isn't quite its share of the width. A
                    // label that would reach past the chart is nudged in, by its width as its characters make it.
                    const middle = `(100% + ${gap}px) * ${((entry.place + 0.5) / columns.length).toFixed(4)} - ${gap / 2}px`;
                    const half = `${(entry.label.length * 0.55).toFixed(2)}ch`;
                    return html`<span style="left: ${`clamp(${half}, ${middle}, 100% - ${half})`}">${entry.label}</span>`;
                })}
            </div>
        </div>`;
    }

    /** A bar with both sides: the side that counts up over zero, the other under it, and a mark at what they come to. */
    private stacks(bill: Shown, span: number, zero: number): TemplateResult {
        const sum = (segments: Segment[]) => segments.reduce((total, segment) => total + segment.value, 0);
        const up = sum(bill.segments);
        const down = sum(bill.against);
        return html`<span class="stack up" style="bottom: ${zero}%; height: ${(up / span) * 100}%"
                >${this.stripes(bill.segments, up || 1, "height")}</span
            ><span class="stack down" style="top: ${100 - zero}%; height: ${(down / span) * 100}%"
                >${this.stripes(bill.against, down || 1, "height")}</span
            >${up > 0 && down > 0 ? html`<i class="net" style="bottom: ${zero + ((up - down) / span) * 100}%"></i>` : nothing}`;
    }

    /** What the bar pointed at holds: its cost by element, its consumption and what that cost on average. */
    private tip(
        site: Site,
        part: Period | undefined,
        column: Column,
        bill: Shown,
        digits: number,
        across: number,
        opens: boolean,
    ): TemplateResult {
        const segments = [
            ...bill.segments.filter((segment) => segment.value > 0),
            ...bill.against.filter((segment) => segment.value > 0).map((segment) => ({ ...segment, value: -segment.value })),
        ];
        const used = column.ledger.consumption;
        const paid = averagePrice(site, bill, used);
        // On the bar's far side from the nearer edge, so it is never cut by the card.
        const side = across < 0.5 ? `left: ${(across + 1 / 48) * 100}%` : `right: ${(1 - across + 1 / 48) * 100}%`;
        return html`<div class="look-tip tip" style=${side} aria-hidden="true">
            <b>${this.columnLabel(part, column)}</b>
            ${segments.length > 1 ? segments.map((segment) => this.entry(segment, this.money(segment.value, digits))) : nothing}
            <span class=${segments.length > 1 ? "rule" : ""}
                ><span>${this.text("card.total")}</span><b>${this.money(bill.total, digits)}</b></span
            >
            ${
                column.future || !shows(this.config, "show_usage")
                    ? nothing
                    : html`<span
                          ><span>${this.text(sells(site) ? "card.sold_total" : "card.used")}</span
                          ><span>${this.number(used, 0, used < 10 ? 2 : 1)}${site.unit ? ` ${site.unit}` : ""}</span></span
                      >`
            }
            ${paid === undefined ? nothing : html`<span><span>${this.text("card.average_price")}</span><span>${this.price(site, paid)}</span></span>`}
            ${opens && !column.future && this.hovered?.touch ? html`<em>${this.text("card.open_again")}</em>` : nothing}
        </div>`;
    }

    /** Follows a mouse or a pen over the bars. A finger presses them instead. */
    private hover(event: PointerEvent, count: number): void {
        if (event.pointerType === "touch") {
            return;
        }
        const index = Math.floor(alongBars(event) * count);
        if (index !== this.hovered?.index || this.hovered.touch) {
            this.hovered = { index, touch: false };
        }
    }

    /** A press on a bar opens its period. A finger has no hover, so its first press shows the popup and the second opens. */
    private press(index: number, open?: () => void): void {
        const touch = this.touching;
        this.touching = false;
        if (touch && !(this.hovered?.touch && this.hovered.index === index)) {
            this.hovered = { index, touch };
            return;
        }
        open?.();
    }

    /** Where a moment is along the bars, in bars from the left, by its share of the bar it is in. */
    private across(columns: Column[], at: number): number {
        const index = columns.findIndex((column) => at < column.end);
        const column = columns[index];
        return column ? index + Math.max(at - column.start, 0) / (column.end - column.start) : columns.length;
    }

    /** Shows the period a bar stands for: a day's hour, a week's or a month's day, a year's month. */
    private open(part: "hour" | "day" | "month", start: number): void {
        const zone = this.zone();
        this.hovered = undefined;
        this.picked = part;
        // Rounded, as a day is an hour off its length when the clocks change, and a month up to some days.
        this.offset = Math.round((periodStart(part, start, zone) - periodStart(part, Date.now(), zone)) / (BAR_HOURS[part] * HOUR_MS));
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
        return html`<div class="look-scroll list bill" style=${this.listStyle()}>
            <div class="lines">
                ${bill.elements.map(
                    (element) => html`
                        ${
                            several
                                ? html`<div class="element">
                                      <span class="line-name" title=${element.element.name}
                                          ><i class="dot" style="background: ${element.color}"></i>${element.element.name}</span
                                      ><span>${this.money(element.value)}</span>
                                  </div>`
                                : nothing
                        }
                        ${listed(element, config.lines ?? "all").map(
                            (item) =>
                                html`<div class="item ${several ? "" : "flat"}">
                                    <span class="line-name" title=${item.item.name}
                                        >${item.color ? html`<i class="dot" style="background: ${item.color}"></i>` : nothing}${item.item.name}</span
                                    ><span>${this.money(item.value)}</span>
                                </div>`,
                        )}
                    `,
                )}
                <div class="rule"></div>
                ${
                    mode === "separate" && bill.tax !== 0
                        ? html`<div class="sum"><span>${this.text("card.before_tax")}</span><span>${this.money(bill.beforeTax)}</span></div>
                              <div class="sum">
                                  <span
                                      >${
                                          rates.length === 1
                                              ? this.text("card.tax_rate").replace("{rate}", this.number(rates[0], 0, 2))
                                              : this.text("card.tax")
                                      }</span
                                  ><span>${this.money(bill.tax)}</span>
                              </div>`
                        : nothing
                }
                <div class="sum big">
                    <span>${this.text(mode === "none" && bill.tax !== 0 ? "card.total_before_tax" : "card.total")}</span
                    ><span>${this.money(bill.total)}</span>
                </div>
                ${
                    mode === "included" && bill.tax !== 0
                        ? html`<div class="sum small">
                              <span>${this.text("card.of_which_tax")}</span><span>${this.money(bill.tax)}</span>
                          </div>`
                        : nothing
                }
            </div>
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
        return entries.length
            ? html`${entries.map(
                  (entry) =>
                      html`<span
                          ><i class="dot" style="background: ${entry.color}"></i
                          ><span class="legend-name">${entry.name}</span>${this.money(entry.value)}</span
                      >`,
              )}`
            : nothing;
    }

    // ---- Texts ----

    /** The period's name and what is said beside it. `within` a sentence a name has no capital of its own. */
    private label(view: View, within = false): [string, string] {
        const day: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "numeric" };
        const named = (key: string) => (within ? this.text(key).toLocaleLowerCase(this.language()) : this.text(key));
        switch (view.period) {
            case "hour": {
                const time = (at: number) => clock(at, this.language(), this.zone());
                return [`${time(view.from)}–${time(view.to)}`, this.format(view.from, day)];
            }
            case "day": {
                const back = Math.round((periodStart("day", Date.now(), this.zone()) - view.from) / (24 * HOUR_MS));
                return back === 0 || back === 1
                    ? [named(back ? "card.yesterday" : "card.today"), this.format(view.from, day)]
                    : [this.format(view.from, { ...day, year: "numeric" }), ""];
            }
            case "week": {
                const short: Intl.DateTimeFormatOptions = { day: "numeric", month: "numeric" };
                return [
                    named("card.week").replace("{number}", String(weekNumber(view.from, this.zone()))),
                    `${this.format(view.from, short)}–${this.format(view.to - 1, short)}`,
                ];
            }
            case "month": {
                const month = this.format(view.from, { month: "long", year: "numeric" });
                return [within ? month : this.capital(month), ""];
            }
            default:
                return [this.format(view.from, { year: "numeric" }), ""];
        }
    }

    private capital(text: string): string {
        return text.charAt(0).toLocaleUpperCase(this.language()) + text.slice(1);
    }

    private columnLabel(part: Period | undefined, column: Column): string {
        if (part === undefined || part === "hour") {
            const time = (at: number) => clock(at, this.language(), this.zone());
            return `${time(column.start)}–${time(column.end)}`;
        }
        return part === "month"
            ? this.capital(this.format(column.start, { month: "long", year: "numeric" }))
            : this.format(column.start, { weekday: "short", day: "numeric", month: "numeric" });
    }

    /**
     * A few labels under the bars, each with the place of the bar it is under: an hour's slots, every sixth hour of a day,
     * weekdays, days of a month, every other month of a year.
     */
    private axis(view: View): { place: number; label: string }[] {
        const columns = view.columns ?? [];
        const under = (label: (column: Column) => string) => columns.map((column, place) => ({ place, label: label(column) }));
        switch (view.period) {
            case "hour": {
                const every = Math.ceil(columns.length / 4);
                return under((column) => clock(column.start, this.language(), this.zone())).filter((entry) => entry.place % every === 0);
            }
            case "day":
                // By the clock's hour, as a day has 23 or 25 bars when the clocks change. The last bar is named too, so
                // the labels reach both ends.
                return under((column) => String(hourOf(column.start, this.zone()))).filter(
                    (entry) => Number(entry.label) % 6 === 0 || entry.place === columns.length - 1,
                );
            case "week":
                return under((column) => this.format(column.start, { weekday: "short" }));
            case "year":
                return under((column) => this.format(column.start, { month: "short" })).filter((entry) => entry.place % 2 === 0);
            default: {
                const places = [0, 1, 2, 3, 4].map((step) => Math.round((step * (columns.length - 1)) / 4));
                return under((column) => this.format(column.start, { day: "numeric" })).filter((entry) => places.includes(entry.place));
            }
        }
    }

    private price(site: Site, value: number): string {
        return `${this.number(value, 2)} ${site.price_unit}`;
    }

    public static get styles(): CSSResultGroup {
        return [
            cardStyles,
            css`
                .now {
                    flex: none;
                    font-size: 13px;
                    line-height: 20px;
                    white-space: nowrap;
                    color: var(--secondary-text-color);
                }
                .amounts {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                }
                .amount {
                    flex: 1 1 0;
                    min-width: 0;
                    text-align: center;
                }
                .period {
                    font-size: 14px;
                    line-height: 20px;
                    white-space: nowrap;
                }
                .period span {
                    margin-inline-start: 6px;
                    font-size: 12px;
                    color: var(--secondary-text-color);
                }
                .amount > div:nth-child(2) {
                    height: 30px;
                }
                .facts {
                    height: 16px;
                    font-size: 12px;
                    line-height: 16px;
                    color: var(--secondary-text-color);
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                /* Cut, it would say nothing. The total has it as its tooltip. */
                .narrow .fees {
                    display: none;
                }
                .estimate {
                    box-sizing: border-box;
                    height: ${ESTIMATE}px;
                    padding: 8px 10px;
                    border-radius: 12px;
                    background: var(--utility-ground);
                    font-size: 13px;
                    line-height: 20px;
                }
                .row {
                    display: flex;
                    justify-content: space-between;
                    gap: 8px;
                    white-space: nowrap;
                }
                .row-label,
                .line-name,
                .legend-name {
                    min-width: 0;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }
                .row-label {
                    color: var(--secondary-text-color);
                }
                .row-value {
                    flex: none;
                    font-variant-numeric: tabular-nums;
                }
                .progress {
                    position: relative;
                    margin: 5px 0;
                }
                .progress div {
                    height: 4px;
                    border-radius: 2px;
                    overflow: hidden;
                    background: var(--utility-track);
                }
                .progress i {
                    display: block;
                    height: 100%;
                    border-radius: 2px;
                    background: var(--primary-color);
                    transition: width var(--utility-slide);
                }
                /* How much of the period has passed. */
                .progress u {
                    position: absolute;
                    top: -3px;
                    width: 2px;
                    height: 10px;
                    margin-inline-start: -1px;
                    border-radius: 1px;
                    background: var(--primary-text-color);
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
                    top: 12px;
                }
                .share-bar {
                    display: flex;
                    height: 8px;
                    border-radius: 4px;
                    overflow: hidden;
                    background: var(--utility-track);
                }
                .share-bar i {
                    transition: width var(--utility-slide);
                }
                .share-bar.against {
                    height: 5px;
                    margin-top: 3px;
                }
                /* The chart takes the spare room, and gives way to the least it can be drawn in once the list has. */
                .chart {
                    flex: 1 1 auto;
                    min-height: ${chartHeight(CHART_ROWS[0])}px;
                }
                .held .list {
                    flex: 0 1000 auto;
                    min-height: min(${LIST_LEAST}px, var(--listed, ${LIST_LEAST}px));
                }
                .bars {
                    display: flex;
                    padding: 0 ${PLOT_SIDE}px;
                    align-items: flex-end;
                    gap: 2px;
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
                .grid.zero {
                    border-top-color: var(--secondary-text-color);
                }
                .column {
                    position: relative;
                    flex: 1 1 0;
                    min-width: 0;
                    height: 100%;
                    display: flex;
                    flex-direction: column-reverse;
                }
                .column.lit {
                    background: var(--utility-lit);
                }
                .column i {
                    display: block;
                    flex: none;
                }
                button.column:focus-visible {
                    outline: 2px solid var(--primary-color);
                    outline-offset: -2px;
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
                /* The part under way is still growing. */
                .column.current > * {
                    opacity: 0.55;
                }
                .frame > .tip {
                    top: 4px;
                }
                .usage-line {
                    position: absolute;
                    inset: 0 ${PLOT_SIDE}px;
                    width: calc(100% - ${2 * PLOT_SIDE}px);
                    height: 100%;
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
                .legend-name {
                    margin-inline-end: 0.3em;
                }
                .legend {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 0 14px;
                    font-size: 12px;
                    line-height: 20px;
                    color: var(--secondary-text-color);
                }
                .legend > span {
                    display: flex;
                    align-items: center;
                    min-width: 0;
                    max-width: 100%;
                    white-space: nowrap;
                }
                /* Its own block, so the first line's and the last one's padding count in the height measured. */
                /* On the baseline by itself, which is a pixel under the middle of the capitals. */
                .bill .dot {
                    position: relative;
                    top: -1px;
                }
                .bill .lines {
                    display: flow-root;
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
                .element {
                    font-weight: 500;
                    padding: calc(6px - var(--tight, 0px) / 2) 0 calc(2px - var(--tight, 0px) / 2);
                }
                .element:first-child {
                    padding-top: 0;
                }
                .item {
                    padding: calc(2px - var(--tight, 0px) / 2) 0;
                    padding-inline-start: 13px;
                    color: var(--secondary-text-color);
                }
                .item.flat {
                    padding-inline-start: 0;
                }
                .bill .rule {
                    border-top: 1px solid var(--divider-color);
                    margin: 8px 0 4px;
                }
                .sum {
                    padding: calc(2px - var(--tight, 0px) / 2) 0;
                }
                .sum.big {
                    font-size: 16px;
                }
                .sum.small {
                    font-size: 12px;
                    color: var(--secondary-text-color);
                }
                @media (prefers-reduced-motion: reduce) {
                    .progress i,
                    .share-bar i {
                        transition: none;
                    }
                }
            `,
        ];
    }
}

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
