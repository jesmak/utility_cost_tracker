/** The smallest of 1, 2, 2.5 and 5 times a power of ten that is at least the value. */
export function niceUp(value: number): number {
    if (!(value > 0)) {
        return 0;
    }
    const power = 10 ** Math.floor(Math.log10(value));
    const lead = value / power;
    // A hair's allowance, as a division can leave 2.0000000001 of what is 2.
    return (lead <= 1.000001 ? 1 : lead <= 2.000001 ? 2 : lead <= 2.500001 ? 2.5 : lead <= 5.000001 ? 5 : 10) * power;
}

/** The decimals a scale's numbers need for its step to show, as 0.0005 and 0.001 are both 0.001 at three. */
export function decimals(step: number): number {
    if (!(step > 0)) {
        return 0;
    }
    const power = Math.floor(Math.log10(step));
    // A step of 2.5 has one decimal more than its power of ten.
    const half = Math.abs(step / 10 ** power - 2.5) < 0.001 ? 1 : 0;
    return Math.min(Math.max(-power + half, 0), 6);
}

/** A scale of two to four round steps that reaches the value. */
function scale(value: number): { step: number; steps: number } {
    const step = niceUp(value / 3);
    return { step, steps: step ? Math.max(Math.ceil(value / step - 1e-9), 2) : 2 };
}

/**
 * A scale of round steps from `bottom` under zero to `top` over it, about three in all, with at least one on each side
 * that has anything. `below` is the steps under zero, none without a bottom.
 */
export function twoSided(top: number, bottom: number): { step: number; steps: number; below: number } {
    if (!(bottom > 0)) {
        return { ...scale(top), below: 0 };
    }
    const step = niceUp((top + bottom) / 3);
    const above = top > 0 ? Math.ceil(top / step - 1e-9) : 0;
    const below = Math.max(Math.ceil(bottom / step - 1e-9), 1);
    return { step, steps: Math.max(above + below, 2), below };
}
