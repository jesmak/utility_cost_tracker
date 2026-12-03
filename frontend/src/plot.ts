/** What the cards' charts share. */
import { css } from "lit";

/** A scale's numbers for its unseen copy, which makes its column as wide as the widest, in the chart and its axis. */
export function scaleRoom(numbers: string[]): string {
    return numbers.join("\n");
}

/** The charts' faint ground, edge and grid, so a flat line still reads as a chart. */
export const plotStyles = css`
    :host {
        --plot-ground: color-mix(in srgb, var(--secondary-text-color) 6%, transparent);
        --plot-border: color-mix(in srgb, var(--secondary-text-color) 22%, transparent);
        --plot-grid: color-mix(in srgb, var(--secondary-text-color) 12%, transparent);
        --plot-radius: 4px;
    }
    /* A scale's numbers are at the card's edge, where its other parts end, and the widest has this gap to the chart. */
    .scale,
    .room {
        position: relative;
        flex: none;
        box-sizing: border-box;
        min-width: 1ch;
        padding-right: 6px;
        font-variant-numeric: tabular-nums;
        font-size: 10.5px;
        line-height: 14px;
        color: var(--secondary-text-color);
        white-space: nowrap;
    }
    .scale.rate,
    .room.rate {
        padding: 0 0 0 6px;
    }
    [data-room]::before {
        content: attr(data-room);
        display: block;
        height: 0;
        overflow: hidden;
        visibility: hidden;
        white-space: pre;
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
