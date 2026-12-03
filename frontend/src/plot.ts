/** What the cards' charts share. */
import { css } from "lit";

/** The room a scale's numbers need beside the chart. They start at the card's edge, where its other parts do. */
export function scaleWidth(numbers: string[]): string {
    return `calc(${Math.max(1, ...numbers.map((number) => number.length))}ch + 6px)`;
}

/** The charts' faint ground, edge and grid, so a flat line still reads as a chart. */
export const plotStyles = css`
    :host {
        --plot-ground: color-mix(in srgb, var(--secondary-text-color) 6%, transparent);
        --plot-border: color-mix(in srgb, var(--secondary-text-color) 22%, transparent);
        --plot-grid: color-mix(in srgb, var(--secondary-text-color) 12%, transparent);
        --plot-radius: 4px;
    }
`;
