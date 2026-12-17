/** The styles both cards have: the shared looks, and the parts they both draw. */
import { css } from "lit";

import { fadeStyles } from "./fade";
import { lookDialog, lookHeader, lookLine, lookMessage, lookPlot, lookScroll, lookSegments, lookTip } from "./look";
import { plotStyles } from "./plot";
import { PART_GAP } from "./size";

export const cardStyles = [
    lookHeader,
    lookScroll,
    lookLine,
    lookPlot,
    lookTip,
    lookDialog,
    lookSegments,
    lookMessage,
    fadeStyles,
    plotStyles,
    css`
        :host {
            display: block;
            /* For the card inside to fill the rows its cell is held to. */
            height: 100%;
            --plot-grid: color-mix(in srgb, var(--secondary-text-color) 14%, transparent);
            --utility-ground: color-mix(in srgb, var(--secondary-text-color) 6%, transparent);
            --utility-track: color-mix(in srgb, var(--secondary-text-color) 14%, transparent);
            --utility-lit: color-mix(in srgb, var(--secondary-text-color) 12%, transparent);
            --utility-slide: 0.6s ease-out;
        }
        ha-card {
            display: flex;
            flex-direction: column;
            gap: calc(${PART_GAP}px + var(--gap-grows, 0px));
            justify-content: safe center;
            box-sizing: border-box;
            position: relative;
            padding: 16px;
            overflow: hidden;
            transition: none;
        }
        ha-card.narrow {
            padding: 12px;
        }
        ha-card.narrow > * {
            --look-pad: 12px;
        }
        ha-card.line {
            padding: 0;
            gap: 0;
        }
        ha-card > * {
            flex: none;
        }
        /* The line under the title is a part of the header, so it takes the gap back. */
        .look-header + .look-sub {
            margin-top: calc(-${PART_GAP + 2}px - var(--gap-grows, 0px));
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        b {
            font-weight: 500;
            color: var(--primary-text-color);
        }
        button {
            font: inherit;
            color: inherit;
            background: none;
            border: 0;
            padding: 0;
            cursor: pointer;
        }
        button:disabled {
            cursor: default;
        }
        .tap {
            cursor: pointer;
            border-radius: 4px;
        }
        .tap:focus-visible,
        .arrow:focus-visible,
        .close:focus-visible {
            outline: 2px solid var(--primary-color);
            outline-offset: 1px;
        }
        .look-line.tap:focus-visible {
            outline-offset: -2px;
            border-radius: calc(var(--ha-card-border-radius, 12px) - 1px);
        }
        .big {
            flex: none;
            font-size: 24px;
            line-height: 30px;
            font-weight: 500;
            white-space: nowrap;
            font-variant-numeric: tabular-nums;
            color: var(--primary-text-color);
        }
        .big small {
            font-size: 13px;
            font-weight: 400;
            color: var(--secondary-text-color);
        }
        .arrow {
            flex: none;
            display: flex;
            align-items: center;
            justify-content: center;
            width: 32px;
            height: 32px;
            border-radius: 50%;
            color: var(--secondary-text-color);
            --mdc-icon-size: 20px;
        }
        .arrow ha-icon,
        .close ha-icon {
            display: flex;
        }
        .close {
            flex: none;
            display: grid;
            place-items: center;
            width: 40px;
            height: 40px;
            margin: -4px -8px -4px 0;
            border-radius: 50%;
            color: var(--secondary-text-color);
            --mdc-icon-size: 20px;
        }
        .arrow:disabled {
            opacity: 0.3;
        }
        @media (hover: hover) {
            .tap:hover {
                background: var(--utility-lit);
            }
            .close:hover,
            .arrow:not(:disabled):hover {
                color: var(--primary-text-color);
                background: var(--utility-lit);
            }
        }
        /* As high as the window lets it be, as a whole card is mostly charts, which are no use cut. */
        .look-dialog {
            padding: 0;
            max-height: calc(100dvh - 16px);
            overflow: auto;
            scrollbar-width: thin;
            scrollbar-color: color-mix(in srgb, var(--secondary-text-color) 40%, transparent) transparent;
        }
        /* The whole card in the dialog draws no frame of its own, as the dialog is its card. Set on the card, not on the
           dialog, whose own background reads the same variable. */
        :host([in-dialog]) ha-card {
            --ha-card-border-width: 0;
            --ha-card-box-shadow: none;
            --ha-card-background: transparent;
        }
    `,
];
