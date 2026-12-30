// src/lib/tripFormat.ts — small text helpers shared by the transport, stay and summary pages

/** UTC keeps a date from slipping back a day in US time zones. */
export const fmtDate = (iso: string, opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-GB", {...opts, timeZone: "UTC"}).format(new Date(`${iso}T00:00:00Z`));

/** "Sat 10 Oct" */
export const shortDay = (iso: string) => fmtDate(iso, {weekday: "short", day: "numeric", month: "short"}).replace(",", "");

/** "10–13 Oct", or "27 Oct – 1 Nov" across months */
export function shortRange(from: string, to: string) {
    const end = fmtDate(to, {day: "numeric", month: "short"});
    return from.slice(0, 7) === to.slice(0, 7)
        ? `${fmtDate(from, {day: "numeric"})}–${end}`
        : `${fmtDate(from, {day: "numeric", month: "short"})} – ${end}`;
}

export const nightsBetween = (from: string, to: string) =>
    Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** Duffel sends "PT15H10M"; the other sources send readable text. */
export function duration(raw: string | null | undefined) {
    const iso = raw?.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?$/);
    if (!iso) return raw ?? "";
    const [, d, h, m] = iso;
    return [d && `${d} d`, h && `${h} h`, m && `${m} min`].filter(Boolean).join(" ");
}

/** A dollar amount when the estimate is one clear number ("425.57 USD"), else null. */
export function usd(raw: string | null | undefined) {
    const found = raw?.match(/^(?:from )?\$?([\d,]+(?:\.\d+)?)(?: USD)?$/i);
    return found && /\$|USD/i.test(raw!) ? Number(found[1].replace(/,/g, "")) : null;
}

/** "425.57 USD" → "$426", "from 19 USD" → "from $19". Anything else is shown as it came. */
export function price(raw: string | null | undefined) {
    const amount = usd(raw);
    if (amount === null) return raw || "No price found";
    return `${/^from /i.test(raw!) ? "from " : ""}$${Math.round(amount).toLocaleString("en-US")}`;
}

export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const CONFIDENCE: Record<string, string> = {
    date_verified: "Price checked for your dates",
    corroborated: "Seen on more than one site",
    unverified: "Price not confirmed",
};