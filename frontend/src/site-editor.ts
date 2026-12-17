/** What the two cards' editors share: the site read for the names of its elements, and the form around a card's schema. */
import { LitElement, html, nothing } from "lit";
import type { PropertyValues, TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { DOMAIN, ELEMENT_COLOR_NAMES, INCOME_COLOR_NAME } from "./const";
import { colorPlace } from "./cost";
import { Typing, dropdown, helperOf, typedOnly } from "./editor-parts";
import type { Text } from "./editor-parts";
import type { HomeAssistant } from "./hass";
import { browserLanguage, translate } from "./localize/localize";
import { ICON_MODES, iconModeOf } from "./types";
import type { Site, SiteCardConfig, SiteElement } from "./types";

export type FormData = Record<string, unknown>;

interface SchemaEntry {
    name: string;
    /** A label of the entry's own, for one named by the site. */
    label?: string;
}

/** The title and the icon, which every editor starts with after its layout, and the site. `colored` is of an icon with a state. */
export function siteFields(config: SiteCardConfig, text: Text, colored = false): FormData[] {
    const custom = iconModeOf(config) === "custom";
    return [
        { name: "title", selector: { text: {} } },
        dropdown("icon_mode", ICON_MODES, text),
        ...(custom ? [{ name: "icon", selector: { icon: {} } }] : []),
        ...(colored && (!custom || config.icon?.trim()) ? [{ name: "icon_color", selector: { boolean: {} } }] : []),
        { name: "site", required: true, selector: { config_entry: { integration: DOMAIN } } },
    ];
}

export function numberField(name: string, min: number, max?: number, step: number | "any" = 1, unit?: string): FormData {
    return { name, selector: { number: { min, ...(max === undefined ? {} : { max }), step, mode: "box", unit_of_measurement: unit } } };
}

/** A colour for each element by name, which shows the one of its place until one is picked. */
export function colorFields(site: Site, elements: SiteElement[], text: Text): FormData {
    return {
        // Not flattened, so the colours are an object by the elements' ids.
        name: "colors",
        type: "expandable",
        title: text("editor.colors"),
        schema: elements.map((element) => ({
            name: element.id,
            label: element.name,
            selector: {
                ui_color: {
                    default_color: element.income
                        ? INCOME_COLOR_NAME
                        : ELEMENT_COLOR_NAMES[colorPlace(site, element) % ELEMENT_COLOR_NAMES.length],
                },
            },
        })),
    };
}

/** The ticks of the parts shown as the card's own `show_` options. Those of other layouts stay as they are. */
export function partsFromTicks(config: FormData, offered: readonly string[]): void {
    const ticked = config.shown as string[] | undefined;
    delete config.shown;
    if (ticked) {
        offered.forEach((part) => (config[part] = ticked.includes(part)));
    }
}

/** Leaves out what is empty, what is at its default and the elements at the theme's colour. */
export function tidy(config: FormData, defaults: FormData): void {
    const colors = Object.entries((config.colors as Record<string, string> | undefined) ?? {}).filter(
        ([, color]) => color && color !== "default",
    );
    config.colors = colors.length ? Object.fromEntries(colors) : undefined;
    // The utility's icon needs no icon, and one kept in the YAML would turn the mode back.
    if (config.icon_mode === "auto") {
        delete config.icon;
    }
    for (const [key, value] of Object.entries(config)) {
        const empty = value === undefined || value === null || value === "" || (Array.isArray(value) && !value.length);
        if (empty || defaults[key] === value) {
            delete config[key];
        }
    }
}

export abstract class SiteEditor<Config extends SiteCardConfig> extends LitElement {
    @property({ attribute: false }) public hass?: HomeAssistant;
    @state() protected config = {} as Config;
    @state() protected site?: Site;
    /** The site last asked for, so it is asked once. */
    private asked?: string;
    private readonly typing = new Typing(this, () => this.send());
    /** The fields typed into, whose change waits for a pause. */
    protected abstract readonly typed: readonly string[];

    protected abstract data(): FormData;
    protected abstract schema(text: Text): FormData[];
    /** The form's data as a configuration, without what is at its default. */
    protected abstract configFrom(data: FormData): Config;

    public setConfig(config: Config): void {
        this.config = { ...config };
    }

    protected willUpdate(changed: PropertyValues): void {
        if (changed.has("config") || changed.has("hass")) {
            this.readSite();
        }
    }

    protected render(): TemplateResult | typeof nothing {
        if (!this.hass) {
            return nothing;
        }
        const text = (key: string) => this.text(key);
        return html`
            <ha-form
                .hass=${this.hass}
                .data=${this.data()}
                .schema=${this.schema(text)}
                .computeLabel=${(entry: SchemaEntry) => entry.label ?? this.text(`editor.${entry.name}`)}
                .computeHelper=${(entry: SchemaEntry) => helperOf(text, entry.name)}
                @value-changed=${this.valueChanged}
            ></ha-form>
        `;
    }

    private readSite(): void {
        const entry = this.config.site;
        if (!this.hass?.callWS || entry === this.asked) {
            return;
        }
        this.asked = entry;
        this.site = undefined;
        if (!entry) {
            return;
        }
        this.hass
            .callWS<Site>({ type: `${DOMAIN}/site`, entry_id: entry })
            .then((site) => {
                if (this.asked === entry) {
                    this.site = site;
                }
            })
            .catch(() => {
                // Without the site what it names is left out, and the rest of the editor works.
            });
    }

    private valueChanged(event: CustomEvent<{ value: FormData }>): void {
        event.stopPropagation();
        const config = this.configFrom({ ...event.detail.value });
        const typed = typedOnly(config, this.config, this.typed);
        this.config = config;
        this.typing.changed(typed);
    }

    private send(): void {
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: this.config }, bubbles: true, composed: true }));
    }

    private text(key: string): string {
        return translate(this.hass?.locale?.language ?? this.hass?.language ?? browserLanguage(), key);
    }
}
