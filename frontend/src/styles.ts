/** The styles both cards have: the shared looks, and the parts they both draw. */
import { css } from "lit";

import { fadeStyles } from "./fade";
import { lookDialog, lookHeader, lookLine, lookPlot, lookScroll, lookTip } from "./look";
import { plotStyles } from "./plot";
import { PART_GAP } from "./size";

export const cardStyles = [
    lookHeader,
    lookScroll,
    lookLine,
    lookPlot,
    lookTip,
    lookDialog,
    fadeStyles,
    plotStyles,
    css`
        :host {
            display: block;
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
        .look-header:has(.look-disc) + .look-sub {
            margin-top: calc(-${PART_GAP + 2}px - var(--gap-grows, 0px));
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        b {
            font-weight: 500;
            color: var(--primary-text-color);
        }
        .message {
            font-size: 13px;
            color: var(--secondary-text-color);
        }
        ha-card.line > .message {
            padding: 16px 12px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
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
        .arrow:focus-visible {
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
        .segments {
            display: flex;
            height: 28px;
            box-sizing: border-box;
            border: 1px solid var(--divider-color);
            border-radius: 14px;
            overflow: hidden;
        }
        .segment {
            flex: 1 1 0;
            min-width: 0;
            position: relative;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 4px;
            padding: 0 4px;
            font-size: 12px;
            line-height: 16px;
            white-space: nowrap;
            color: var(--secondary-text-color);
            --mdc-icon-size: 16px;
        }
        .segment ha-icon,
        .arrow ha-icon {
            display: flex;
        }
        .segment.on {
            color: var(--primary-color);
            font-weight: 500;
            background: color-mix(in srgb, var(--primary-color) 14%, transparent);
        }
        /* Out of the flow, but still laid out, so its width can be measured. */
        .segments.icons .segment-name {
            position: absolute;
            visibility: hidden;
        }
        /* Inside the control, which clips. An outer ring would lose its sides. */
        .segment:focus-visible {
            outline: 2px solid var(--primary-color);
            outline-offset: -2px;
            border-radius: 14px;
        }
        /* What an empty chart says in the middle of its plot. */
        .empty {
            position: absolute;
            inset: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 0 16px;
            font-size: 13px;
            text-align: center;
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
        .arrow:disabled {
            opacity: 0.3;
        }
        @media (hover: hover) {
            .segment:not(.on):hover {
                color: var(--primary-text-color);
            }
            .tap:not(.look-line):hover {
                background: var(--utility-lit);
            }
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
