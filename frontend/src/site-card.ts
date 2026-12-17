/**
 * What the cost card and the price card share: the site they show, the line that opens the whole card in a dialog, the
 * figures that open their sensors, how the card fits its width, and the texts and numbers in the viewer's own language. Neither card's height depends on anything measured here but the length of a bill.
 */
import { LitElement, html, nothing } from "lit";
import type { PropertyValues, TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { DOMAIN, ICONS } from "./const";
import { dateFormat, numberFormat } from "./format";
import type { EntityRegistryEntry, HomeAssistant } from "./hass";
import { gridRows, heightStyle, removedOptions, validHeight, validListRows, validRows } from "./list-size";
import { browserLanguage, translate } from "./localize/localize";
import { fitSegments, lineRest, markBar, measureLine, placeDialog, problem } from "./look";
import type { LineFit, LinePart } from "./look";
import { drawnScale, fitLegend } from "./plot";
import { CHART_ROWS, rowsFor, spread, validChartRows, wholeRowsFor } from "./size";
import { ICON_MODES, iconModeOf } from "./types";
import type { Site, SiteCardConfig } from "./types";

/** A card narrower than this has 12 px of padding. */
const NARROW_PX = 400;
/** A plot lower than this has a message's icon beside its text. */
const MESSAGE_PX = 52;
/** The card's parts that have the gaps between them. The line under the title belongs to the header. */
const PARTS = [".look-header", ".look-segments", ".amounts", ".estimate", ".share", ".chart", ".list", ".length", ".tiles"];
/** What holds a card to a height or a layout, which the whole card in a line's dialog is without. */
const OWN_OPTIONS = ["layout", "rows", "height", "grid_options", "layout_options"];

/** Why the card can't show its site, with its text's key in `common`. */
export interface Trouble {
    kind: "setup" | "missing" | "unavailable";
    text: string;
}

/** The integration's own entities in a registry, which are looked up again only when the registry changes. */
const own = new WeakMap<object, EntityRegistryEntry[]>();

function ownEntities(entities: HomeAssistant["entities"]): EntityRegistryEntry[] {
    if (!entities) {
        return [];
    }
    let found = own.get(entities);
    if (!found) {
        found = Object.values(entities).filter((entity): entity is EntityRegistryEntry => entity?.platform === DOMAIN);
        own.set(entities, found);
    }
    return found;
}

/** The first site there is, so the card picker's preview shows something. */
export async function firstSite(hass?: HomeAssistant): Promise<Record<string, unknown>> {
    try {
        const entries = await hass?.callWS?.<{ entry_id: string }[]>({ type: "config_entries/get", domain: DOMAIN });
        return entries?.length ? { site: entries[0].entry_id } : {};
    } catch {
        return {};
    }
}

export abstract class SiteCard<Config extends SiteCardConfig> extends LitElement {
    @property({ attribute: false }) public hass?: HomeAssistant;
    @property({ attribute: false }) public layout?: string;
    @state() protected config?: Config;
    @state() protected site?: Site;
    /** What went wrong reading the site. */
    @state() protected failed?: "not_found" | "unavailable";
    @state() private narrow = false;
    /** A plot with a message in it is too low for the icon over the text. */
    @state() protected low = false;
    @state() private lineFit: LineFit = { rest: "words", label: true };
    /** The share of its chart's height the legend takes, which the chart's scale is ended so far over its bars for. */
    @state() protected headroom = 0;
    /** The part of the chart's height, from its top, where the legend covers the numbers on the left. */
    @state() protected covered = 0;

    /** Counts the reads started, so an answer that a later read has overtaken is dropped. */
    protected reads = 0;
    private readonly resizes = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(() => this.measure());
    private observed?: Element;
    /** The whole card, drawn in the line's dialog while it is open. */
    private inner?: SiteCard<Config>;

    /** Reads what the card shows. */
    protected abstract read(): Promise<void>;
    /** The card's height while it follows its own settings, in pixels. */
    protected abstract ownHeight(): number;
    /** The least height the card can be held to. */
    protected abstract leastHeight(): number;
    /** Takes over what another card has read, so a dialog opens with it. */
    protected abstract adopt(other: this): void;
    /** Closes a popup a touch opened, at a touch anywhere else. */
    protected abstract touchedElsewhere(): void;

    public connectedCallback(): void {
        super.connectedCallback();
        document.addEventListener("pointerdown", this.touched);
        // Back on the page, what was read may be old. The first time, the first update reads.
        if (this.hasUpdated) {
            void this.read();
            this.requestUpdate();
        }
    }

    public disconnectedCallback(): void {
        super.disconnectedCallback();
        document.removeEventListener("pointerdown", this.touched);
        this.stopFollowing();
        this.resizes?.disconnect();
        this.observed = undefined;
        // Off the page a dialog keeps its open attribute, and would come back open but no longer placed over the line.
        this.renderRoot.querySelector<HTMLDialogElement>("dialog[open]")?.close();
    }

    private readonly touched = (event: Event) => {
        // Another card's chart is elsewhere too.
        const own = (target: EventTarget) => target instanceof Element && target.matches(".frame") && this.renderRoot.contains(target);
        if (!event.composedPath().some(own)) {
            this.touchedElsewhere();
        }
    };

    /** Home Assistant hands over a new `hass` on every state change, none of which the card reads. */
    protected shouldUpdate(changed: PropertyValues): boolean {
        if (changed.size > 1 || !changed.has("hass")) {
            return true;
        }
        const before = changed.get("hass") as HomeAssistant | undefined;
        return (
            !before ||
            this.language(before) !== this.language() ||
            before.config?.time_zone !== this.hass?.config?.time_zone ||
            before.entities !== this.hass?.entities
        );
    }

    protected updated(changed: PropertyValues): void {
        if (this.inner && changed.has("hass")) {
            this.inner.hass = this.hass;
        }
        const card = this.renderRoot.querySelector("ha-card");
        if (card && this.isConnected && card !== this.observed) {
            this.resizes?.disconnect();
            // Its border box, as measuring changes the padding, which would call the observer again.
            this.resizes?.observe(card, { box: "border-box" });
            this.observed = card;
        }
        markBar(this, this.renderRoot.querySelector<HTMLElement>(".look-scroll"));
        this.measure();
    }

    // ---- Settings ----

    protected fail(key: string, options?: string[]): never {
        throw new Error(translate(browserLanguage(), `common.${key}`).replace("{options}", options?.join(", ") ?? ""));
    }

    /** The checks both cards have. `least` is the fewest rows the card can be held to by its own options. */
    protected checkShared(config: Config, layouts: readonly string[], removed: readonly string[], least: number): void {
        const gone = [...removed.filter((name) => name in config), ...removedOptions(config)];
        if (gone.length) {
            this.fail("removed_options", gone);
        }
        if (config.layout != null && !layouts.includes(config.layout)) {
            this.fail("invalid_option", ["layout"]);
        }
        if (!validRows(config, least) || !validHeight(config, least) || !validListRows(config)) {
            this.fail("invalid_size", [String(least)]);
        }
        if (!validChartRows(config.chart_rows, CHART_ROWS)) {
            this.fail("invalid_option", ["chart_rows"]);
        }
        if (config.icon_mode != null && !ICON_MODES.includes(config.icon_mode)) {
            this.fail("invalid_option", ["icon_mode"]);
        }
    }

    protected isLine(): boolean {
        return this.config?.layout === "line";
    }

    // ---- Height ----

    /** In units of 50 px, for a masonry view. */
    public getCardSize(): number {
        const config = this.config;
        const rows = config && gridRows(config);
        return Math.ceil((this.isLine() ? 56 : rows ? rows * 64 - 8 : this.ownHeight()) / 50);
    }

    /** Left to itself the card has rows by what its site is made of, so it asks for none, which fits the cell to it. */
    public getGridOptions(): Record<string, unknown> {
        const columns = { columns: 12, min_columns: this.leastColumns(), max_columns: 12 };
        if (this.isLine()) {
            return { ...columns, rows: 1, min_rows: 1, max_rows: 1 };
        }
        const rows = this.config && gridRows(this.config);
        return { ...columns, ...(rows ? { rows } : {}), min_rows: rowsFor(this.leastHeight()) };
    }

    protected leastColumns(): number {
        return 12;
    }

    /** Whether the card's height is set from outside: rows of the layout tab, or its own `rows` or `height`. */
    protected held(): boolean {
        return !this.isLine() && heightStyle(this.config ?? {}, this.layout) !== "";
    }

    /** The card around its content, or around what keeps it from showing any, which leaves the height as it is. */
    protected card(content: TemplateResult, trouble?: Trouble): TemplateResult {
        const line = this.isLine();
        const height = line ? "height: 56px" : heightStyle(this.config ?? {}, this.layout) || `height: ${wholeRowsFor(this.ownHeight())}px`;
        // The dialog is there over a trouble too, so one that is open stays open.
        return html`<ha-card class="${this.narrow ? "narrow" : ""} ${line ? "line" : ""} ${this.held() ? "held" : ""}" style=${height}>
                ${trouble ? this.without(trouble) : content}
            </ha-card>
            ${
                line
                    ? html`<dialog
                          class="look-dialog"
                          aria-label=${this.heading() || nothing}
                          @close=${this.dialogClosed}
                          @click=${this.dialogClick}
                      ></dialog>`
                    : nothing
            }`;
    }

    // ---- Parts ----

    /** The site's name unless the card has a title of its own. One of spaces is none. */
    protected heading(): string {
        return (this.config?.title || this.site?.name || "").trim();
    }

    /** The icon's disc, in the colour of what the card shows where it has one, or nothing without an icon. */
    private disc(color?: string): TemplateResult | typeof nothing {
        const icon = iconModeOf(this.config) === "custom" ? this.config?.icon?.trim() : (ICONS[this.site?.utility ?? ""] ?? ICONS.other);
        return icon
            ? html`<div class="look-disc" style=${color ? `--look-state: ${color}` : nothing}><ha-icon .icon=${icon}></ha-icon></div>`
            : nothing;
    }

    protected head(aside: TemplateResult | typeof nothing, color?: string): TemplateResult {
        return this.header(this.heading(), this.disc(color), aside);
    }

    private header(title: string, disc: TemplateResult | typeof nothing, aside: TemplateResult | typeof nothing = nothing): TemplateResult {
        return html`<div class="look-header">
            ${disc}<span class="look-title" title=${title || nothing}>${title}</span>${aside}${this.closeButton()}
        </div>`;
    }

    /** Whether this is the whole card in a line's dialog, which then has the dialog's close button in its header. */
    private inDialog(): boolean {
        return this.hasAttribute("in-dialog");
    }

    private closeButton(): TemplateResult | typeof nothing {
        return this.inDialog()
            ? html`<button
                  type="button"
                  class="close"
                  title=${this.text("card.close")}
                  aria-label=${this.text("card.close")}
                  @click=${() => this.closest("dialog")?.close()}
              >
                  <ha-icon icon="mdi:close"></ha-icon>
              </button>`
            : nothing;
    }

    /** What keeps the card from showing its site. `unavailable` is the text of a failure that passes. */
    protected trouble(unavailable: string): Trouble | undefined {
        if (!this.config?.site) {
            return { kind: "setup", text: "no_site" };
        }
        return (
            this.failed &&
            (this.failed === "not_found" ? { kind: "missing", text: "not_found" } : { kind: "unavailable", text: unavailable })
        );
    }

    /** The trouble in the middle of the card, under what the configuration itself gives the header. */
    private without({ kind, text }: Trouble): TemplateResult {
        const said = (beside: boolean) => problem(kind, this.text(`common.${text}`), { beside });
        if (this.isLine()) {
            return html`<div class="look-line look-line-inset">${said(true)}</div>`;
        }
        const config = this.config!;
        const title = (config.title ?? "").trim();
        const disc = iconModeOf(config) === "custom" ? this.disc() : nothing;
        const headed = Boolean(title) || disc !== nothing || this.inDialog();
        // Two rows have no room for the icon over the text under a header.
        const rows = gridRows(config) ?? rowsFor(this.ownHeight());
        return html`${headed ? this.header(title, disc) : nothing}${said(headed && rows < 3)}`;
    }

    // ---- The line and its dialog ----

    /** The card in one row, which opens the whole card in a dialog. */
    protected line(main: TemplateResult | string, rest: LinePart[], color?: string): TemplateResult {
        const title = this.heading();
        return html`<div
            class="look-line look-line-inset tap look-fit-${this.lineFit.rest}"
            role="button"
            tabindex="0"
            aria-haspopup="dialog"
            title=${title || nothing}
            @click=${this.openDialog}
            @keydown=${(event: KeyboardEvent) => this.pressed(event, this.openDialog)}
        >
            ${this.disc(color)}
            <span class="look-line-main">${main}</span>
            ${lineRest(rest, this.lineFit)}
        </div>`;
    }

    private readonly openDialog = (): void => {
        const dialog = this.renderRoot.querySelector<HTMLDialogElement>("dialog");
        const line = this.renderRoot.querySelector<HTMLElement>("ha-card");
        if (!dialog || !line || dialog.open || !this.config) {
            return;
        }
        const inner = document.createElement(this.localName) as SiteCard<Config>;
        const full = Object.fromEntries(Object.entries(this.config).filter(([key]) => !OWN_OPTIONS.includes(key)));
        (inner as unknown as { setConfig(config: unknown): void }).setConfig(full);
        inner.adopt(this);
        inner.hass = this.hass;
        inner.toggleAttribute("in-dialog", true);
        this.inner = inner;
        dialog.replaceChildren(inner);
        dialog.showModal();
        placeDialog(dialog, line);
        void inner.updateComplete.then(() => dialog.open && placeDialog(dialog, line));
        window.addEventListener("resize", this.place);
        window.addEventListener("scroll", this.place, true);
    };

    private readonly place = (): void => {
        const dialog = this.renderRoot.querySelector<HTMLDialogElement>("dialog");
        const line = this.renderRoot.querySelector<HTMLElement>("ha-card");
        if (dialog?.open && line) {
            placeDialog(dialog, line);
        }
    };

    private stopFollowing(): void {
        window.removeEventListener("resize", this.place);
        window.removeEventListener("scroll", this.place, true);
    }

    private readonly dialogClosed = (): void => {
        this.stopFollowing();
        this.renderRoot.querySelector("dialog")?.replaceChildren();
        this.inner = undefined;
        this.renderRoot.querySelector<HTMLElement>(".look-line")?.focus();
    };

    /** A tap on the backdrop, outside the dialog's box, closes it. */
    private readonly dialogClick = (event: MouseEvent): void => {
        const dialog = event.currentTarget as HTMLDialogElement;
        const box = dialog.getBoundingClientRect();
        const outside = event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
        if (event.target === dialog && outside) {
            dialog.close();
        }
    };

    private pressed(event: KeyboardEvent, act: () => void): void {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            act();
        }
    }

    // ---- The figures' sensors ----

    /** The site's own sensor with a translation key. None for one that is disabled, which the frontend doesn't list. */
    protected sensor(key: string): string | undefined {
        const { entities, devices } = this.hass ?? {};
        const entry = this.config?.site;
        return ownEntities(entities).find(
            (entity) => entity.translation_key === key && devices?.[entity.device_id ?? ""]?.config_entries.includes(entry ?? ""),
        )?.entity_id;
    }

    /** A figure that stands for a sensor, which a press opens, or the figure alone when there is nothing to open. */
    protected tappable(entity: string | undefined, content: TemplateResult | string, part = "", title?: string): TemplateResult {
        if (!entity) {
            return html`<span class=${part} title=${title ?? nothing}>${content}</span>`;
        }
        const open = () =>
            this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: entity }, bubbles: true, composed: true }));
        return html`<span
            class="${part} tap"
            role="button"
            tabindex="0"
            title=${title ?? nothing}
            @click=${open}
            @keydown=${(event: KeyboardEvent) => this.pressed(event, open)}
            >${content}</span
        >`;
    }

    // ---- Measuring ----

    /**
     * Places what whole rows leave over when there is no chart to take it: around the bill's lines, then in the gaps, and
     * the rest above and below the parts. `content` is what the parts take.
     */
    protected spread(content: number, lines?: HTMLElement | null, count = 0): void {
        const card = this.renderRoot.querySelector<HTMLElement>("ha-card");
        if (!card) {
            return;
        }
        const parts = card.querySelectorAll(`:scope > :is(${PARTS.join(", ")})`);
        // A chart takes the room itself, and so does a trouble in the content's place.
        const charted = this.isLine() || card.querySelector(".chart, .look-message") !== null;
        const { line, gap } = spread(charted ? 0 : card.offsetHeight - content, count, parts.length - 1);
        card.style.setProperty("--gap-grows", `${gap}px`);
        if (line) {
            lines?.style.setProperty("--tight", `${-line}px`);
        }
    }

    /**
     * What follows the card's size: its padding, and how the segments, the line and the legend fit. Measured in the
     * observer and after a render, not in the next frame, so a resized card is never painted half settled.
     */
    protected measure(): void {
        const card = this.renderRoot.querySelector<HTMLElement>("ha-card");
        if (!card?.offsetWidth) {
            return;
        }
        this.narrow = card.offsetWidth < NARROW_PX;
        fitSegments(card);
        const told = card.querySelector(".look-plot > .look-message")?.parentElement;
        if (told) {
            this.low = told.clientHeight < MESSAGE_PX;
        }
        if (this.isLine() && card.querySelector(".look-line")) {
            const fit = measureLine(card, this.lineFit);
            if (fit.rest !== this.lineFit.rest) {
                this.lineFit = fit;
            }
        }
        const legend = card.querySelector<HTMLElement>(".look-legend");
        const { share, covers } = fitLegend(legend, legend?.closest<HTMLElement>(".look-plot") ?? null, drawnScale(card));
        this.headroom = share;
        this.covered = covers;
    }

    // ---- Texts ----

    protected money(value: number, digits = 2): string {
        return numberFormat(this.language(), {
            style: "currency",
            currency: this.site!.currency,
            minimumFractionDigits: digits,
            maximumFractionDigits: digits,
        }).format(value);
    }

    protected number(value: number, digits: number, most = digits): string {
        return numberFormat(this.language(), { minimumFractionDigits: digits, maximumFractionDigits: most }).format(value);
    }

    protected format(at: number, options: Intl.DateTimeFormatOptions): string {
        return dateFormat(this.language(), { ...options, timeZone: this.zone() }).format(at);
    }

    /** Home Assistant's own zone, which the integration's periods and the recorder's days are counted in. */
    protected zone(): string | undefined {
        return this.hass?.config?.time_zone;
    }

    protected language(hass = this.hass): string {
        return hass?.locale?.language ?? hass?.language ?? browserLanguage();
    }

    protected text(key: string): string {
        return translate(this.language(), key);
    }
}
