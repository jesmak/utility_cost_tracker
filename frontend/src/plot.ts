/** What the cards' charts share. */
import { css } from "lit";

export const NUMBER_HEIGHT = 15;
/** The gap from a number to its line and to the chart's edge, and the legend's to the chart's edges and the bars. */
export const NUMBER_GAP = 3;
const LEGEND_PADDING = 6;
/** The most of a chart's height that is kept clear for the legend. A lower chart has it over its bars. */
export const LEGEND_SHARE = 0.3;
/** Half a character of an axis label, as a share of the narrowest chart's width. */
const LABEL_SHARE = 0.013;

/** Whether a label centred at a share of its chart's width stays within the chart, at the narrowest the card gets. */
export const labelFits = (share: number, label: string) => Math.min(share, 1 - share) >= label.length * LABEL_SHARE;

/** A scale's numbers for their unseen copy, which is as wide as the widest could be, the unit included. */
export const numbersRoom = (numbers: string[], unit: string) => numbers.map((number) => `${number} ${unit}`).join("\n");

/**
 * Makes the legend as wide as its widest line, which a wrapped one isn't by itself, and with `beside` no wider than leaves
 * the numbers on the left clear. Returns how much of its chart's height it takes, and whether it reaches over those
 * numbers. They are measured by their unseen copy, which stays the same when some are left out, or the two would take
 * turns. `scale` is what the card is drawn at.
 */
export function fitLegend(
    legend: HTMLElement | null,
    plot: HTMLElement | null,
    scale: number,
    beside = false,
): { share: number; reaches: boolean } {
    if (!legend || !plot?.clientHeight) {
        return { share: 0, reaches: false };
    }
    const room = (plot.querySelector<HTMLElement>("[data-room]")?.offsetWidth ?? 0) + 2 * NUMBER_GAP;
    legend.style.width = "";
    legend.style.maxWidth = beside ? `${plot.clientWidth - room - NUMBER_GAP}px` : "";
    const entries = [...legend.children].map((entry) => entry.getBoundingClientRect());
    const width = Math.max(...entries.map((entry) => entry.right)) - Math.min(...entries.map((entry) => entry.left));
    legend.style.width = `${Math.ceil(width / scale + 2 * LEGEND_PADDING)}px`;
    const share = (legend.offsetHeight + 2 * NUMBER_GAP) / plot.clientHeight;
    return { share: Math.min(Math.round(share * 100) / 100, 1), reaches: legend.offsetLeft < room };
}

/** The charts' faint ground, edge and grid, so a flat line still reads as a chart. */
export const plotStyles = css`
    :host {
        --plot-ground: color-mix(in srgb, var(--secondary-text-color) 6%, transparent);
        --plot-border: color-mix(in srgb, var(--secondary-text-color) 22%, transparent);
        --plot-grid: color-mix(in srgb, var(--secondary-text-color) 12%, transparent);
        --plot-radius: 4px;
    }
    /* Each number is under its line, over the bars. */
    .numbers {
        position: absolute;
        inset: 0;
        container-type: size;
        pointer-events: none;
    }
    .numbers [data-room]::before {
        content: attr(data-room);
        white-space: pre;
    }
    .numbers [data-room] {
        visibility: hidden;
        font-style: normal;
    }
    .numbers span,
    .numbers [data-room] {
        position: absolute;
        left: ${NUMBER_GAP}px;
        margin-top: ${NUMBER_GAP}px;
        padding: 0 4px;
        border-radius: 3px;
        font-size: 10.5px;
        line-height: ${NUMBER_HEIGHT}px;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
        color: var(--secondary-text-color);
        background: color-mix(in srgb, var(--card-background-color, var(--ha-card-background)) 70%, transparent);
    }
    .numbers.rate span {
        left: auto;
        right: ${NUMBER_GAP}px;
    }
    /* A low chart has room for the first number only. */
    @container (max-height: 72px) {
        .numbers span + span {
            display: none;
        }
    }
    /* Over the chart, whose bars end under it. */
    .legend.inside {
        position: absolute;
        top: ${NUMBER_GAP}px;
        right: ${NUMBER_GAP}px;
        max-width: calc(100% - ${2 * NUMBER_GAP}px);
        max-height: calc(100% - ${2 * NUMBER_GAP}px);
        overflow: hidden;
        box-sizing: border-box;
        display: flex;
        flex-wrap: wrap;
        gap: 0 10px;
        padding: 0 ${LEGEND_PADDING}px;
        border-radius: 3px;
        font-size: 11px;
        line-height: 18px;
        color: var(--secondary-text-color);
        background: color-mix(in srgb, var(--card-background-color, var(--ha-card-background)) 80%, transparent);
        pointer-events: none;
    }
    .legend.inside span {
        display: flex;
        align-items: center;
    }
    .legend.inside i {
        flex: none;
        margin: 0 6px 0 0;
    }
    .axis-row {
        flex: none;
        display: flex;
    }
    .axis-row .axis {
        flex: 1 1 0;
        min-width: 0;
    }
`;
