/** The price card's visual editor. The height mode is set in YAML only. */
import { LitElement, html, nothing } from "lit";
import type { PropertyValues, TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { DOMAIN, ELEMENT_COLOR_NAMES, INCOME_COLOR_NAME } from "./const";
import { colorPlace, sells } from "./cost";
import type { HomeAssistant } from "./hass";
import { browserLanguage, translate } from "./localize/localize";
import {
    COLOR_BY,
    DEFAULT_HOURS_PAST,
    PREDICTION_STARTS,
    PRICE_PARTS,
    SCOPES,
    predictionStart,
    showsCharts,
    showsPart,
    splitsBars,
} from "./price-types";
import type { PricePart, UtilityPriceCardConfig } from "./price-types";
import { rowStepData, rowStepSchema, tidyRowStep } from "./rows";
import type { Site } from "./types";

interface SchemaEntry {
    name: string;
    /** A label of the entry's own, for one named by the site. */
    label?: string;
}

const DEFAULTS: Record<string, unknown> = {
    ...Object.fromEntries(PRICE_PARTS.map((part) => [part, true])),
    hours_past: DEFAULT_HOURS_PAST,
    scope: "all",
    color_by: "elements",
    split_thresholds: false,
    grey_others: false,
    show_known_prices: true,
};

function schema(site: Site | undefined, config: UtilityPriceCardConfig, text: (key: string) => string) {
    const hours = { number: { min: 0, max: 168, step: 1, mode: "box", unit_of_measurement: "h" } };
    const elements = site?.elements.filter((element) => Boolean(element.income) === sells(site)) ?? [];
    const moved = elements.filter((element) => site?.items.some((item) => item.element === element.id && item.kind === "sensor"));
    // A card that only ever shows the changing price has nothing to split when one element makes it.
    const changing = config.scope === "changing" && !showsPart(config, "show_toggle") && moved.length > 0;
    const splits = !site || (changing ? moved : elements).length > 1;
    const charts = showsCharts(config);
    const offered = (part: PricePart) =>
        part === "show_split" ? splits && (!charts || splitsBars(config)) : part === "show_price_legend" ? charts : true;
    return [
        { name: "site", required: true, selector: { config_entry: { integration: DOMAIN } } },
        { name: "title", selector: { text: {} } },
        {
            name: "parts",
            type: "expandable",
            flatten: true,
            title: text("editor.parts"),
            schema: PRICE_PARTS.filter(offered).map((name) => ({ name, selector: { boolean: {} } })),
        },
        {
            name: "scope",
            selector: { select: { mode: "dropdown", options: SCOPES.map((value) => ({ value, label: text(`editor.scope_${value}`) })) } },
        },
        ...(showsPart(config, "show_chart") || showsPart(config, "show_match")
            ? [
                  { name: "hours_past", selector: hours },
                  { name: "hours_future", selector: hours },
              ]
            : []),
        ...(showsPart(config, "show_prediction")
            ? [
                  {
                      name: "prediction_start",
                      selector: {
                          select: {
                              mode: "dropdown",
                              options: PREDICTION_STARTS.filter((value) => value !== "chart_end" || showsPart(config, "show_chart")).map(
                                  (value) => ({ value, label: text(`editor.prediction_start_${value}`) }),
                              ),
                          },
                      },
                  },
                  ...(predictionStart(config) === "now" ? [{ name: "show_known_prices", selector: { boolean: {} } }] : []),
                  { name: "prediction_days", selector: { number: { min: 1, max: 31, step: 1, mode: "box" } } },
              ]
            : []),
        ...(charts
            ? [
                  {
                      name: "price_soft_max",
                      selector: { number: { min: 0, step: "any", mode: "box", unit_of_measurement: site?.price_unit } },
                  },
              ]
            : []),
        {
            name: "color_by",
            selector: {
                select: { mode: "dropdown", options: COLOR_BY.map((value) => ({ value, label: text(`editor.color_by_${value}`) })) },
            },
        },
        ...(config.color_by === "thresholds"
            ? [
                  {
                      name: "thresholds",
                      selector: {
                          object: {
                              multiple: true,
                              label_field: "value",
                              fields: {
                                  value: {
                                      label: text("editor.threshold_value"),
                                      required: true,
                                      selector: { number: { step: "any", mode: "box" } },
                                  },
                                  color: { label: text("editor.threshold_color"), required: true, selector: { ui_color: {} } },
                              },
                          },
                      },
                  },
                  ...(elements.length > 1
                      ? [
                            {
                                name: "threshold_element",
                                selector: {
                                    select: {
                                        mode: "dropdown",
                                        options: elements.map((element) => ({ value: element.id, label: element.name })),
                                    },
                                },
                            },
                        ]
                      : []),
                  ...(splits && charts ? [{ name: "split_thresholds", selector: { boolean: {} } }] : []),
                  ...(splits && charts && config.split_thresholds ? [{ name: "grey_others", selector: { boolean: {} } }] : []),
              ]
            : elements.length && charts
              ? [
                    {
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
                                        : ELEMENT_COLOR_NAMES[colorPlace(site!, element) % ELEMENT_COLOR_NAMES.length],
                                },
                            },
                        })),
                    },
                ]
              : []),
        ...rowStepSchema(config, text),
    ];
}

export class UtilityPriceCardEditor extends LitElement {
    @property({ attribute: false }) public hass?: HomeAssistant;
    @state() private config: UtilityPriceCardConfig = { type: "custom:utility-price-card" };
    @state() private site?: Site;
    /** The site last asked for, so it is asked once. */
    private asked?: string;

    public setConfig(config: UtilityPriceCardConfig): void {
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
        return html`
            <ha-form
                .hass=${this.hass}
                .data=${{ ...DEFAULTS, ...rowStepData(this.config), prediction_start: predictionStart(this.config) }}
                .schema=${schema(this.site, this.config, (key) => this.text(key))}
                .computeLabel=${(entry: SchemaEntry) => entry.label ?? this.text(`editor.${entry.name}`)}
                .computeHelper=${(entry: SchemaEntry) => this.helper(entry.name)}
                @value-changed=${this.valueChanged}
            ></ha-form>
        `;
    }

    /** The site's elements, for the list of their colours. */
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
                // Without the site its colours are left out, and the rest of the editor works.
            });
    }

    private valueChanged(event: CustomEvent<{ value: UtilityPriceCardConfig }>): void {
        const config: UtilityPriceCardConfig = tidyRowStep(event.detail.value);
        if (config.site !== this.config.site) {
            // Another site's elements have other ids.
            delete config.colors;
            delete config.threshold_element;
        }
        for (const key of ["title", "site", "threshold_element"]) {
            if (!config[key]) {
                delete config[key];
            }
        }
        if (!config.thresholds?.length) {
            delete config.thresholds;
        }
        // Emptied, the future is all that is known. A zero is the current hour alone.
        if (typeof config.hours_future !== "number") {
            delete config.hours_future;
        }
        // Left at its default it is left out, as the default goes by whether the chart above is shown.
        const unset = { ...config, prediction_start: undefined };
        const untouched = !this.config.prediction_start && config.prediction_start === predictionStart(this.config);
        if (untouched || predictionStart(config) === predictionStart(unset)) {
            delete config.prediction_start;
        }
        if (!(Number(config.prediction_days) > 0)) {
            delete config.prediction_days;
        }
        if (!(Number(config.price_soft_max) > 0)) {
            delete config.price_soft_max;
        }
        // An element left at the theme's colour is left out, and so is the whole option without any picked.
        const colors = Object.entries(config.colors ?? {}).filter(([, color]) => color && color !== "default");
        if (colors.length) {
            config.colors = Object.fromEntries(colors);
        } else {
            delete config.colors;
        }
        // The defaults are shown in the form but left out of the configuration.
        for (const [key, value] of Object.entries(DEFAULTS)) {
            if (config[key] === value || config[key] === undefined || config[key] === null) {
                delete config[key];
            }
        }
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
    }

    private text(key: string): string {
        return translate(this.language(), key);
    }

    private helper(name: string): string | undefined {
        const key = `editor.${name}_helper`;
        const helper = translate(this.language(), key);
        return helper === key ? undefined : helper;
    }

    private language(): string {
        return this.hass?.locale?.language ?? this.hass?.language ?? browserLanguage();
    }
}

if (!customElements.get("utility-price-card-editor")) {
    customElements.define("utility-price-card-editor", UtilityPriceCardEditor);
}

declare global {
    interface HTMLElementTagNameMap {
        "utility-price-card-editor": UtilityPriceCardEditor;
    }
}
