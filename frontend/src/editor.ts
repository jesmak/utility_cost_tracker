/**
 * The cost card's visual editor, in the shared order: the layout, the title and the icon, the site, the parts shown with
 * each one's settings, and the bill's greatest height. A setting the layout or the parts have no use
 * for is hidden and stays in the configuration. The card's height is set in YAML only.
 */
import { defaultPositive } from "./cost";
import { dropdown, layoutField, listRowsField, shownField } from "./editor-parts";
import type { Text } from "./editor-parts";
import { heightStyle } from "./list-size";
import { PERIODS } from "./periods";
import { SiteEditor, colorFields, numberField, partsFromTicks, siteFields, tidy } from "./site-editor";
import type { FormData } from "./site-editor";
import { CHART_ROWS, defaultCostRows } from "./size";
import { COST_LAYOUTS, LAYOUT_PARTS, LINES, PARTS_SHOWN, POSITIVES, SOFT_MAXES, TAX_MODES, iconModeOf, shows } from "./types";
import type { UtilityCostCardConfig } from "./types";

const DEFAULTS: FormData = { ...PARTS_SHOWN, layout: "full", icon_mode: "auto", tax: "included", lines: "all" };

export class UtilityCostCardEditor extends SiteEditor<UtilityCostCardConfig> {
    protected readonly typed = ["title", "chart_rows", "list_rows", ...SOFT_MAXES];

    protected data(): FormData {
        const config = this.config;
        return {
            ...DEFAULTS,
            positive: this.site ? defaultPositive(this.site) : "costs",
            chart_rows: defaultCostRows(config),
            ...config,
            icon_mode: iconModeOf(config),
            shown: LAYOUT_PARTS[config.layout ?? "full"].filter((part) => shows(config, part)),
        };
    }

    protected schema(text: Text): FormData[] {
        const { config, site } = this;
        const line = config.layout === "line";
        const chart = shows(config, "show_chart");
        const bill = shows(config, "show_bill");
        const followed = site ? PERIODS.filter((period) => site.periods[period]) : PERIODS;
        const elementName = (id: string) => site?.elements.find((element) => element.id === id)?.name ?? "";
        const list = bill || (shows(config, "show_legend") && shows(config, "show_share") && !chart);
        return [
            layoutField(COST_LAYOUTS, text),
            ...siteFields(config, text),
            {
                name: "period",
                selector: { select: { mode: "dropdown", options: followed.map((value) => ({ value, label: text(`periods.${value}`) })) } },
            },
            shownField(LAYOUT_PARTS[config.layout ?? "full"], (part) => text(`editor.${part}`)),
            ...(chart
                ? [
                      numberField("chart_rows", CHART_ROWS[0], CHART_ROWS.at(-1)),
                      { name: "show_partial", selector: { boolean: {} } },
                      { name: "show_usage", selector: { boolean: {} } },
                      ...(shows(config, "show_usage") ? [numberField("consumption_soft_max", 0, undefined, "any")] : []),
                      numberField("cost_soft_max", 0, undefined, "any"),
                  ]
                : []),
            dropdown("tax", TAX_MODES, text),
            // Which side counts up matters only on a site that has income.
            ...(site?.elements.some((element) => element.income) ? [dropdown("positive", POSITIVES, text)] : []),
            ...(bill ? [dropdown("lines", LINES, text)] : []),
            // Named by the site, so they are offered once the site has been read.
            ...(site
                ? [
                      {
                          name: "hidden_elements",
                          selector: {
                              select: {
                                  multiple: true,
                                  options: site.elements.map((element) => ({ value: element.id, label: element.name })),
                              },
                          },
                      },
                  ]
                : []),
            ...(site && !line
                ? [
                      {
                          name: "picked_items",
                          selector: {
                              select: {
                                  multiple: true,
                                  options: site.items.map((item) => ({
                                      value: item.id,
                                      label: site.elements.length > 1 ? `${elementName(item.element)} · ${item.name}` : item.name,
                                  })),
                              },
                          },
                      },
                      colorFields(site, site.elements, text),
                  ]
                : []),
            ...(list ? listRowsField(heightStyle(config, "grid") !== "") : []),
        ];
    }

    protected configFrom(config: FormData): UtilityCostCardConfig {
        partsFromTicks(config, LAYOUT_PARTS[this.config.layout ?? "full"]);
        if (config.site !== this.config.site) {
            // Another site's elements and items have other ids.
            delete config.hidden_elements;
            delete config.picked_items;
            delete config.colors;
        }
        // An emptied field or a zero is no soft max at all.
        for (const key of SOFT_MAXES) {
            if (!(Number(config[key]) > 0)) {
                delete config[key];
            }
        }
        tidy(config, {
            ...DEFAULTS,
            // The site's own default is left out too, so the card follows the site should its utility change.
            positive: this.site ? defaultPositive(this.site) : "costs",
            // By the layout before, whose default the form showed.
            chart_rows: defaultCostRows(this.config),
        });
        return config as unknown as UtilityCostCardConfig;
    }
}

if (!customElements.get("utility-cost-card-editor")) {
    customElements.define("utility-cost-card-editor", UtilityCostCardEditor);
}

declare global {
    interface HTMLElementTagNameMap {
        "utility-cost-card-editor": UtilityCostCardEditor;
    }
}
