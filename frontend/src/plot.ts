/** What the cards' charts share. */
import { css } from "lit";

export const NUMBER_HEIGHT = 15;
/** The gap from a number to its line and to the chart's edge, and the legend's to the chart's edges and the bars. */
export const NUMBER_GAP = 3;
const LEGEND_PADDING = 5;
/** The most of a chart's height that is kept clear for the legend. A lower chart has it over its bars. */
export const LEGEND_SHARE = 0.3;
/** What the bars at a plot's sides keep from its edge, and that with the plot's border. */
export const PLOT_SIDE = 4;
const INSET = PLOT_SIDE + 1;

/** Where a pointer is along a plot's bars, from 0 up to 1. Beside them it is on the nearest. */
export function alongBars(event: PointerEvent): number {
    const plot = (event.currentTarget as HTMLElement).getBoundingClientRect();
    return Math.min(Math.max((event.clientX - plot.left - INSET) / (plot.width - 2 * INSET), 0), 1 - 1e-6);
}

/** Half a character of an axis label, as a share of the narrowest chart's width. */
const LABEL_SHARE = 0.013;

/** Whether a label centred at a share of its chart's width stays within the chart, at the narrowest the card gets. */
export const labelFits = (share: number, label: string) => Math.min(share, 1 - share) >= label.length * LABEL_SHARE;

/** A scale's numbers for their unseen copy, which is as wide as the widest could be, the unit included. */
export const numbersRoom = (numbers: string[], unit: string) => numbers.map((number) => `${number} ${unit}`).join("\n");

/**
 * What a card is drawn at, as a dialog slides in scaled. Its own width is the exact one: `offsetWidth` is rounded, and a
 * width of part pixels would pass for a scale and leave the legend a hair too narrow for its text.
 */
export function drawnScale(card: HTMLElement): number {
    const own = parseFloat(getComputedStyle(card).width) || card.offsetWidth;
    return card.getBoundingClientRect().width / own || 1;
}

/**
 * Makes the legend as wide as its widest line, which a wrapped one isn't by itself. Returns how much of its chart's height
 * it takes, and the part of the height where it covers the numbers on the left, 0 when it doesn't reach them. The numbers
 * are measured by their unseen copy, which stays the same when some are left out. `scale` is what the card is drawn at.
 */
export function fitLegend(legend: HTMLElement | null, plot: HTMLElement | null, scale: number): { share: number; covers: number } {
    if (!legend || !plot?.clientHeight) {
        return { share: 0, covers: 0 };
    }
    const room = (plot.querySelector<HTMLElement>("[data-room]")?.offsetWidth ?? 0) + 2 * NUMBER_GAP;
    legend.style.width = "";
    const entries = [...legend.children].map((entry) => entry.getBoundingClientRect());
    const width = Math.max(...entries.map((entry) => entry.right)) - Math.min(...entries.map((entry) => entry.left));
    legend.style.width = `${Math.ceil(width / scale + 2 * LEGEND_PADDING)}px`;
    const part = (height: number) => Math.min(Math.round((height / plot.clientHeight) * 100) / 100, 1);
    return {
        share: part(legend.offsetHeight + 2 * NUMBER_GAP),
        covers: legend.offsetLeft < room ? part(legend.offsetHeight) : 0,
    };
}

/** A scale's numbers and the legend, on the shared plates, and the axis under the plot. */
export const plotStyles = css`
    .chart {
        display: flex;
        flex-direction: column;
        min-height: 0;
    }
    /* The popup is beside the plot, which clips what it holds. */
    .frame {
        position: relative;
        flex: 1 1 0;
        min-height: 0;
        display: flex;
    }
    .frame > .look-plot {
        flex: 1 1 0;
        min-width: 0;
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
    .numbers .look-plate {
        left: ${NUMBER_GAP}px;
        margin-top: ${NUMBER_GAP}px;
        font-variant-numeric: tabular-nums;
    }
    .numbers.rate .look-plate {
        left: auto;
        right: ${NUMBER_GAP}px;
    }
    /* A low chart has room for the first number only. */
    @container (max-height: 72px) {
        .numbers span + span {
            display: none;
        }
    }
    .look-plate.look-legend {
        top: ${NUMBER_GAP}px;
        right: ${NUMBER_GAP}px;
        box-sizing: border-box;
        max-width: calc(100% - ${2 * NUMBER_GAP}px);
        max-height: calc(100% - ${2 * NUMBER_GAP}px);
        overflow: hidden;
        flex-wrap: wrap;
        gap: 0 10px;
    }
    .look-legend > span {
        display: flex;
        align-items: center;
        min-width: 0;
        max-width: 100%;
        white-space: nowrap;
    }
    .dot {
        display: inline-block;
        flex: none;
        width: 8px;
        height: 8px;
        border-radius: 2px;
        margin-inline-end: 5px;
    }
    /* As wide as the bars, so its labels are under them. */
    .axis {
        flex: none;
        position: relative;
        margin: 0 ${INSET}px;
        height: 18px;
        box-sizing: border-box;
        padding-top: 4px;
        font-size: 10.5px;
        line-height: 14px;
        font-variant-numeric: tabular-nums;
        color: var(--secondary-text-color);
    }
    .axis span {
        position: absolute;
        transform: translateX(-50%);
        white-space: nowrap;
    }
    .tip {
        display: flex;
        flex-direction: column;
        min-width: 120px;
        max-width: 70%;
    }
    .tip > span {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        color: var(--secondary-text-color);
    }
    /* A name too long for the popup wraps under itself, and its amount stays on the right. */
    .tip > span > :first-child {
        display: flex;
        min-width: 0;
        white-space: normal;
    }
    .tip > span > :last-child {
        flex: none;
    }
    .tip .dot {
        margin-top: 3.5px;
    }
    .tip .rule {
        margin-top: 2px;
        padding-top: 3px;
        border-top: 1px solid var(--divider-color);
    }
    .tip em {
        font-style: normal;
        color: var(--primary-color);
    }
`;
