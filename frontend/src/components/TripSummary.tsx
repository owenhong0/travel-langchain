// src/components/TripSummary.tsx
// On /summary: the finished trip.
// Inside DateReviewInterrupt (onNext given): "Your trip so far", the last look before approving dates.
import {type ReactNode, useState} from "react";
import {Link} from "react-router-dom";
import {useTripThreadContext} from "../hooks/useTripThreadContext";
import {capital, duration, fmtDate, nightsBetween, price, shortDay, usd} from "../lib/tripFormat";
import type {DatedLeg, InitialTripState, StayLeg, StayOption, TransportLeg, TransportOption} from "../types/orchestrator";

type FinalStay = StayLeg & { selected: StayOption | null };
type FinalLeg = TransportLeg & { selected: TransportOption | null };
type Props = { values?: InitialTripState; isBusy?: boolean; onNext?: () => void };

export function TripSummary({values: given, isBusy, onNext}: Props) {
    const thread = useTripThreadContext();
    const values = given ?? (thread.values as InitialTripState | undefined);

    const stops = values?.dated_itinerary ?? [];
    if (!stops.length) return <p>No itinerary yet.</p>;

    // Before the dates are approved, any transport or stay belongs to an older version of the trip
    const legs = (onNext ? [] : values?.finalized_legs ?? []) as FinalLeg[];
    const stays = (onNext ? [] : values?.finalized_stays ?? []) as FinalStay[];
    const from = stops[0].depart_date;
    const to = stops[stops.length - 1].return_date;
    const countries = new Intl.ListFormat("en").format([...new Set(stops.map(s => s.country))]);
    const wayHome = legs.find(l => l.leg_type === "departure");

    return (
        <section className="step-panel">
            <header>
                <h1 className="step-panel__title">{onNext ? "Your trip so far" : "Your trip plan"}</h1>
                <p className="step-panel__subtitle">
                    {nightsBetween(from, to) + 1} days in {countries}, {fmtDate(from, {day: "numeric", month: "long"})} to{" "}
                    {fmtDate(to, {day: "numeric", month: "long", year: "numeric"})}.
                    {!onNext && " Nothing is booked yet."}
                </p>
            </header>

            <div className="step-panel__body">
                <ol className="stops">
                    {stops.map((stop, i) => {
                        const planned = values?.ordered_destinations?.[i];
                        return (
                            <StopCard
                                key={`${stop.city}-${i}`}
                                stop={stop}
                                note={planned?.city === stop.city ? planned.purpose : undefined}
                                // the leg that arrives here: the flight in, or the one leaving the stop before
                                leg={legs.find(l => l.destination === stop.city
                                    && l.depart_date === (i === 0 ? stop.depart_date : stops[i - 1].return_date))}
                                stay={stays.find(s => s.city === stop.city && s.check_in === stop.depart_date)}
                            />
                        );
                    })}
                </ol>
                {!onNext && (
                    <div className="trip-total">
                        {wayHome && <div>
                            <strong>Home on {shortDay(wayHome.depart_date)}</strong>
                            <TransportLine leg={wayHome}/>
                        </div>}
                        <Total legs={legs} stays={stays}/>
                    </div>
                )}
            </div>

            <footer className="step-panel__footer">
                <CopyLinkButton label={onNext ? "Save for now" : "Copy link"}/>
                {onNext ? (
                    <button className="btn btn--solid" disabled={isBusy} onClick={onNext}>
                        {isBusy ? "Working…" : "Next to flights"}
                    </button>
                ) : <>
                    <button className="btn" onClick={() => window.print()}>Save as PDF</button>
                    <Link className="btn btn--solid" style={{textAlign: "center", textDecoration: "none"}} to="/plan">
                        Plan another trip
                    </Link>
                </>}
            </footer>
        </section>
    );
}

function StopCard({stop, note, leg, stay}: { stop: DatedLeg; note?: string; leg?: FinalLeg; stay?: FinalStay }) {
    const missing = [!leg?.selected && "transport", !stay?.selected && "stay"].filter(Boolean).join(", ");
    const nightly = stay?.selected?.price_per_night_usd;

    return (
        <li className="stop">
            <header>
                <h2>{stop.city}</h2>
                <small>{stop.duration_days} {stop.duration_days === 1 ? "day" : "days"}</small>
            </header>
            <small>{shortDay(stop.depart_date)} – {shortDay(stop.return_date)}</small>
            {note && !leg?.selected && !stay?.selected && <small className="stop__note" title={note}>{note}</small>}
            {leg?.selected && <TransportLine leg={leg}/>}
            {stay?.selected && (
                <MaybeLink url={stay.selected.booking_url}>
                    {stay.selected.name}, {nightly != null ? `$${Math.round(nightly)} a night` : stay.selected.price_estimate || "no price found"}
                </MaybeLink>
            )}
            {missing && <small>Still to plan: {missing}</small>}
        </li>
    );
}

function TransportLine({leg}: { leg: FinalLeg }) {
    const o = leg.selected;
    if (!o) return <small>{leg.origin} to {leg.destination}: still to plan</small>;
    const parts = [`${capital(o.mode)} from ${leg.origin}`, duration(o.duration), price(o.price_estimate)];
    return <MaybeLink url={o.booking_url}>{parts.filter(Boolean).join(", ")}</MaybeLink>;
}

function MaybeLink({url, children}: { url: string | null; children: ReactNode }) {
    return <small>{url ? <a href={url} target="_blank" rel="noreferrer">{children}</a> : children}</small>;
}

/** Adds up only the prices that are a clear dollar amount, and names the rest. */
function Total({legs, stays}: { legs: FinalLeg[]; stays: FinalStay[] }) {
    let total = 0;
    const left: string[] = [];
    for (const l of legs) {
        const amount = usd(l.selected?.price_estimate);
        if (amount === null) left.push(`${l.origin} to ${l.destination}`);
        else total += amount;
    }
    for (const s of stays) {
        if (s.selected?.total_cost_usd == null) left.push(`the ${s.city} stay`);
        else total += s.selected.total_cost_usd;
    }
    return (
        <div>
            <strong>About ${(Math.round(total / 10) * 10).toLocaleString("en-US")} so far</strong>
            <small>
                {left.length > 0 && `Doesn't include ${new Intl.ListFormat("en").format(left)}. `}
                Prices are estimates, so check them before you book.
            </small>
        </div>
    );
}

/** The checkpointer already holds the trip, so saving means keeping its link. */
function CopyLinkButton({label}: { label: string }) {
    const [done, setDone] = useState<string | null>(null);
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            setDone("Link copied");
        } catch {
            setDone("Bookmark this page");
        }
    };
    return <button className="btn" onClick={() => void copy()}>{done ?? label}</button>;
}