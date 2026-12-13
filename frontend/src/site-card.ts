/**
 * What the cost card and the price card share: the site they show, the line that opens the whole card in a dialog, the
 * gestures on a figure that stands for a sensor, how the card fits its width, and the texts and numbers in the viewer's
 * own language. Neither card's height depends on anything measured here but the length of a bill.
 */
import { LitElement, html, nothing } from "lit";
import type { PropertyValues, TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { GestureDetector, isTappable } from "./actions";
import type { Gesture } from "./actions";
import { DOMAIN, ICONS } from "./const";
import type { HomeAssistant } from "./hass";
import { gridRows, heightStyle, removedOptions, validHeight, validListRows, validRows } from "./list-size";
import { browserLanguage, translate } from "./localize/localize";
import { lineRest, markBar, measureLine, placeDialog } from "./look";
import type { LineFit, LinePart } from "./look";
import { fitLegend } from "./plot";
import { CHART_ROWS, rowsFor, spread, validChartRows, wholeRowsFor } from "./size";
import type { Site, SiteCardConfig } from "./types";

/** A card narrower than this has 12 px of padding. */
const NARROW_PX = 400;
/** What a segment has beside its name: the icon with its gap and the padding. The chosen one's bolder name is wider. */
const SEGMENT = { icon: 20, padding: 12, bold: 1.04 };
/** What holds a card to a height or a layout, which the whole card in a line's dialog is without. */
const OWN_OPTIONS = ["layout", "rows", "height", "grid_options", "layout_options"];

/** What the control that chooses what the card shows has in its segments, by the room there is. */
type SegmentsShow = "both" | "names" | "icons";

export interface SegmentOption<T> {
    value: T;
    name: string;
    icon: string;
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
    /** A text key of what went wrong reading the site. */
    @state() protected failed?: string;
    @state() private narrow = false;
    @state() private segmentsShow: SegmentsShow = "both";
    @state() private lineFit: LineFit = { rest: "words", label: true };
    /** The share of its chart's height the legend takes, which the chart's scale is ended so far over its bars for. */
    @state() protected headroom = 0;
    /** Whether the legend reaches over the numbers on the left. */
    @state() protected reaches = false;

    /** Counts the reads started, so an answer that a later read has overtaken is dropped. */
    protected reads = 0;
    private readonly resizes = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(() => this.measure());
    private observed?: Element;
    private readonly gestures = new Map<string, GestureDetector>();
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
        for (const gestures of this.gestures.values()) {
            gestures.dispose();
        }
        this.gestures.clear();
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
        const columns = { columns: 12, min_columns: this.leastColumns() };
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

    /** The card around its content, or around a message in its place, which leaves the height as it is. */
    protected card(content: TemplateResult, message?: string): TemplateResult {
        const line = this.isLine();
        const height = line ? "height: 56px" : heightStyle(this.config ?? {}, this.layout) || `height: ${wholeRowsFor(this.ownHeight())}px`;
        return html`<ha-card class="${this.narrow ? "narrow" : ""} ${line ? "line" : ""} ${this.held() ? "held" : ""}" style=${height}>
            ${message ? html`<div class="message">${this.text(`common.${message}`)}</div>` : content}
        </ha-card>`;
    }

    // ---- Parts ----

    /** The site's name unless the card has a title of its own. One of spaces is none. */
    protected heading(): string {
        return (this.config?.title || this.site?.name || "").trim();
    }

    protected icon(): string {
        return this.config?.icon || (ICONS[this.site?.utility ?? ""] ?? ICONS.other);
    }

    protected head(aside: TemplateResult | typeof nothing): TemplateResult {
        const title = this.heading();
        return html`<div class="look-header">
            <div class="look-disc"><ha-icon .icon=${this.icon()}></ha-icon></div>
            <span class="look-title" title=${title || nothing}>${title}</span>${aside}
        </div>`;
    }

    /** The control that chooses what the whole card shows. Without options yet, its frame alone. */
    protected segments<T extends string>(options: SegmentOption<T>[], chosen: T | undefined, pick: (value: T) => void): TemplateResult {
        return html`<div class="segments ${this.segmentsShow}" role="group">
            ${options.map(
                ({ value, name, icon }) =>
                    html`<button
                        type="button"
                        class="segment ${value === chosen ? "on" : ""}"
                        aria-pressed=${value === chosen}
                        aria-label=${name}
                        title=${this.segmentsShow === "icons" ? name : nothing}
                        @click=${() => pick(value)}
                    >
                        ${this.segmentsShow === "names" ? nothing : html`<ha-icon .icon=${icon}></ha-icon>`}
                        <span class="segment-name">${name}</span>
                    </button>`,
            )}
        </div>`;
    }

    // ---- The line and its dialog ----

    /** The card in one row, which opens the whole card in a dialog. */
    protected line(main: TemplateResult | string, rest: LinePart[]): TemplateResult {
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
                <div class="look-disc"><ha-icon .icon=${this.icon()}></ha-icon></div>
                <span class="look-line-main">${main}</span>
                ${lineRest(rest, this.lineFit)}
            </div>
            <dialog class="look-dialog" aria-label=${title || nothing} @close=${this.dialogClosed} @click=${this.dialogClick}></dialog>`;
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

    // ---- Tap, hold and double tap ----

    /** The site's own sensor with a translation key. None for one that is disabled, which the frontend doesn't list. */
    protected sensor(key: string): string | undefined {
        const { entities, devices } = this.hass ?? {};
        const entry = this.config?.site;
        return Object.values(entities ?? {}).find(
            (entity) =>
                entity?.platform === DOMAIN &&
                entity.translation_key === key &&
                devices?.[entity.device_id ?? ""]?.config_entries.includes(entry ?? ""),
        )?.entity_id;
    }

    /** A figure that stands for a sensor, which takes the gestures, or the figure alone when there is nothing to open. */
    protected tappable(entity: string | undefined, content: TemplateResult | string, part = "", title?: string): TemplateResult {
        if (!entity || !isTappable(this.config ?? {})) {
            return html`<span class=${part} title=${title ?? nothing}>${content}</span>`;
        }
        const gestures = this.gesturesFor(entity);
        return html`<span
            class="${part} tap"
            role="button"
            tabindex="0"
            title=${title ?? nothing}
            @pointerdown=${(event: PointerEvent) => gestures.pointerDown(event)}
            @pointerup=${() => gestures.pointerUp()}
            @pointercancel=${() => gestures.pointerUp()}
            @pointerleave=${() => gestures.pointerUp()}
            @click=${() => gestures.click()}
            @keydown=${(event: KeyboardEvent) => this.pressed(event, () => gestures.click())}
            >${content}</span
        >`;
    }

    private gesturesFor(entity: string): GestureDetector {
        let detector = this.gestures.get(entity);
        if (!detector) {
            detector = new GestureDetector(
                () => this.config,
                (gesture) => this.act(entity, gesture),
            );
            this.gestures.set(entity, detector);
        }
        return detector;
    }

    private act(entity: string, gesture: Gesture): void {
        const { tap_action, hold_action, double_tap_action } = this.config ?? {};
        this.dispatchEvent(
            new CustomEvent("hass-action", {
                detail: { config: { entity, tap_action, hold_action, double_tap_action }, action: gesture },
                bubbles: true,
                composed: true,
            }),
        );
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
        const parts = [...card.children].filter((part) => !part.classList.contains("look-sub"));
        const charted = this.isLine() || card.querySelector(".chart") !== null;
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
        const names = [...card.querySelectorAll<HTMLElement>(".segment-name")].map((name) => name.scrollWidth);
        if (names.length) {
            // The segments are equally wide, so the widest name decides.
            const room = card.querySelector<HTMLElement>(".segments")!.clientWidth / names.length - SEGMENT.padding;
            const widest = Math.max(...names) * SEGMENT.bold;
            this.segmentsShow = widest + SEGMENT.icon <= room ? "both" : widest <= room ? "names" : "icons";
        }
        if (this.isLine() && card.querySelector(".look-line")) {
            const fit = measureLine(card, this.lineFit);
            if (fit.rest !== this.lineFit.rest) {
                this.lineFit = fit;
            }
        }
        const legend = card.querySelector<HTMLElement>(".look-legend");
        // Drawn sizes are unscaled, as a dialog slides in scaled.
        const scale = card.getBoundingClientRect().width / card.offsetWidth;
        const { share, reaches } = fitLegend(legend, legend?.closest<HTMLElement>(".look-plot") ?? null, scale, true);
        this.headroom = share;
        this.reaches = reaches;
    }

    // ---- Texts ----

    protected money(value: number, digits = 2): string {
        return new Intl.NumberFormat(this.language(), {
            style: "currency",
            currency: this.site!.currency,
            minimumFractionDigits: digits,
            maximumFractionDigits: digits,
        }).format(value);
    }

    protected number(value: number, digits: number, most = digits): string {
        return new Intl.NumberFormat(this.language(), { minimumFractionDigits: digits, maximumFractionDigits: most }).format(value);
    }

    protected format(at: number, options: Intl.DateTimeFormatOptions): string {
        return new Intl.DateTimeFormat(this.language(), { ...options, timeZone: this.zone() }).format(at);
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
