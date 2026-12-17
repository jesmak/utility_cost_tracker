/**
 * The price card's visual editor, in the shared order: the layout, the title and the icon, the site, the parts shown
 * with each one's settings. A setting the layout or the parts have no use for is hidden and stays
 * in the configuration. The card's height is set in YAML only.
 */
import { sells } from "./cost";
import { dropdown, layoutField, shownField } from "./editor-parts";
import type { Text } from "./editor-parts";
import {
    COLOR_BY,
    DEFAULT_HOURS_FUTURE,
    DEFAULT_HOURS_PAST,
    DEFAULT_STRETCH,
    PREDICTION_STARTS,
    PRICE_LAYOUTS,
    PRICE_PARTS,
    SCOPES,
    predictionStart,
    showsCharts,
    showsPart,
    splitsBars,
} from "./price-types";
import type { PricePart, UtilityPriceCardConfig } from "./price-types";
import { STRETCHES } from "./prices";
import { SiteEditor, colorFields, numberField, partsFromTicks, siteFields, tidy } from "./site-editor";
import type { FormData } from "./site-editor";
import { CHART_ROWS, DEFAULT_PREDICTION_ROWS, DEFAULT_PRICE_ROWS, PREDICTION_ROWS } from "./size";
import { iconModeOf } from "./types";

const DEFAULTS: FormData = {
    ...Object.fromEntries(PRICE_PARTS.map((part) => [part, showsPart(undefined, part)])),
    layout: "full",
    icon_mode: "auto",
    icon_color: true,
    chart_rows: DEFAULT_PRICE_ROWS,
    prediction_rows: DEFAULT_PREDICTION_ROWS,
    hours_past: DEFAULT_HOURS_PAST,
    hours_future: DEFAULT_HOURS_FUTURE,
    scope: "all",
    color_by: "elements",
    split_thresholds: false,
    grey_others: false,
    show_known_prices: true,
};

export class UtilityPriceCardEditor extends SiteEditor<UtilityPriceCardConfig> {
    protected readonly typed = [
        "title",
        "chart_rows",
        "prediction_rows",
        "hours_past",
        "hours_future",
        "prediction_days",
        "price_soft_max",
    ];

    private elements() {
        const site = this.site;
        return site?.elements.filter((element) => Boolean(element.income) === sells(site)) ?? [];
    }

    /** The parts the settings leave something to show for, in the card's order. */
    private offered(): PricePart[] {
        const { config, site } = this;
        if (config.layout === "line") {
            return ["show_cheapest"];
        }
        const charts = showsCharts(config);
        return PRICE_PARTS.filter((part) =>
            part === "show_split"
                ? this.splits() && (!charts || splitsBars(config))
                : part === "show_price_legend" || part === "show_match"
                  ? charts
                  : part === "show_toggle"
                    ? !site || (this.moved().length > 0 && this.moved().length < this.elements().length)
                    : part === "show_stepper"
                      ? showsPart(config, "show_cheapest") || showsPart(config, "show_dearest")
                      : true,
        );
    }

    private moved() {
        return this.elements().filter((element) => this.site?.items.some((item) => item.element === element.id && item.kind === "sensor"));
    }

    /** Whether there is something to split. A card that only ever shows the changing price has nothing when one element makes it. */
    private splits(): boolean {
        const moved = this.moved();
        const changing = this.config.scope === "changing" && !showsPart(this.config, "show_toggle") && moved.length > 0;
        return !this.site || (changing ? moved : this.elements()).length > 1;
    }

    protected data(): FormData {
        const { config } = this;
        return {
            ...DEFAULTS,
            ...config,
            icon_mode: iconModeOf(config),
            stretch_minutes: String(config.stretch_minutes ?? DEFAULT_STRETCH),
            prediction_start: predictionStart(config),
            shown: this.offered().filter((part) => showsPart(config, part)),
        };
    }

    protected schema(text: Text): FormData[] {
        const { config, site } = this;
        const line = config.layout === "line";
        const elements = this.elements();
        const charts = !line && showsCharts(config);
        const known = !line && showsPart(config, "show_chart");
        const prediction = !line && showsPart(config, "show_prediction");
        const splits = this.splits();
        const tiles = !line || showsPart(config, "show_cheapest");
        const lasting = (minutes: number) =>
            [
                minutes >= 60 ? text("card.hours").replace("{number}", String(Math.floor(minutes / 60))) : "",
                minutes % 60 ? text("card.minutes").replace("{number}", String(minutes % 60)) : "",
            ]
                .filter(Boolean)
                .join(" ");
        return [
            layoutField(PRICE_LAYOUTS, text),
            ...siteFields(config, text, config.color_by === "thresholds"),
            shownField(this.offered(), (part) => text(`editor.${part}`)),
            dropdown("scope", SCOPES, text),
            ...(known ? [numberField("chart_rows", CHART_ROWS[0], CHART_ROWS.at(-1)), numberField("hours_past", 0, 168, 1, "h")] : []),
            // The tiles are counted from the same hours, with the chart or without.
            ...(known || tiles ? [numberField("hours_future", 1, 168, 1, "h")] : []),
            ...(tiles && (showsPart(config, "show_cheapest") || showsPart(config, "show_dearest"))
                ? [
                      {
                          name: "stretch_minutes",
                          required: true,
                          selector: {
                              select: {
                                  mode: "dropdown",
                                  options: STRETCHES.map((minutes) => ({ value: String(minutes), label: lasting(minutes) })),
                              },
                          },
                      },
                  ]
                : []),
            ...(prediction
                ? [
                      numberField("prediction_rows", PREDICTION_ROWS[0], PREDICTION_ROWS.at(-1)),
                      dropdown(
                          "prediction_start",
                          PREDICTION_STARTS.filter((value) => value !== "chart_end" || known),
                          text,
                      ),
                      ...(predictionStart(config) === "now" ? [{ name: "show_known_prices", selector: { boolean: {} } }] : []),
                      numberField("prediction_days", 1, 31),
                  ]
                : []),
            ...(charts ? [numberField("price_soft_max", 0, undefined, "any", site?.price_unit)] : []),
            dropdown("color_by", COLOR_BY, text),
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
                : site && elements.length && charts
                  ? [colorFields(site, elements, text)]
                  : []),
        ];
    }

    protected configFrom(config: FormData): UtilityPriceCardConfig {
        partsFromTicks(config, this.offered());
        if (config.site !== this.config.site) {
            // Another site's elements have other ids.
            delete config.colors;
            delete config.threshold_element;
        }
        config.stretch_minutes = Number(config.stretch_minutes);
        for (const key of ["prediction_days", "price_soft_max"]) {
            if (!(Number(config[key]) > 0)) {
                delete config[key];
            }
        }
        // Left at its default it is left out, as the default goes by whether the chart above is shown.
        const after = config as unknown as UtilityPriceCardConfig;
        const untouched = !this.config.prediction_start && config.prediction_start === predictionStart(this.config);
        if (untouched || predictionStart(after) === predictionStart({ ...after, prediction_start: undefined })) {
            delete config.prediction_start;
        }
        tidy(config, { ...DEFAULTS, stretch_minutes: DEFAULT_STRETCH });
        return after;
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
