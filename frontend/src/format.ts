/** `Intl` formatters, kept: they are slow to make, and a chart redraws on every move of the pointer. */
const numbers = new Map<string, Intl.NumberFormat>();
const dates = new Map<string, Intl.DateTimeFormat>();

function kept<T>(made: Map<string, T>, language: string, options: object, make: () => T): T {
    const key = `${language}|${JSON.stringify(options)}`;
    const format = made.get(key) ?? make();
    made.set(key, format);
    return format;
}

export function numberFormat(language: string, options: Intl.NumberFormatOptions): Intl.NumberFormat {
    return kept(numbers, language, options, () => new Intl.NumberFormat(language, options));
}

export function dateFormat(language: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
    return kept(dates, language, options, () => new Intl.DateTimeFormat(language, options));
}
