// src/components/interrupts/DateReviewInterrupt.tsx  (route: dates/review)
import {useState} from "react";
import {useLocation, useNavigate} from "react-router-dom";
import {useReviewInterrupt} from "../../hooks/useReviewInterrupt";
import {ReviewShell} from "./ReviewShell";
import {UnknownInterruptFallback} from "./UnknownInterruptFallback";
import {HistoricalBanner} from "../HistoricalBanner";
import {ProcessingState} from "../ProcessingState";
import {TripSummary} from "../TripSummary";
import type {DatedLeg} from "../../types/orchestrator.ts";

// Dates stay in UTC: new Date("2026-10-10") would otherwise print as 9 October in Boston.
const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);
const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-GB", {...opts, timeZone: "UTC"}).format(utc(iso));

export function DateReviewInterrupt() {
    const {interrupt, values, isLive, isStreaming, isProcessing, submit} = useReviewInterrupt("date_review");
    const [selected, setSelected] = useState(0);
    const {pathname, state} = useLocation();
    const navigate = useNavigate();

    if (isProcessing) return <ProcessingState/>;
    const stops = interrupt?.dated_itinerary ?? [];
    if (!stops.length) return <UnknownInterruptFallback/>;

    // Next shows "Your trip so far" first. The graph resumes only from there.
    if (state?.confirming && values) {
        return <TripSummary values={values} isBusy={isStreaming} onNext={() => void submit("approve")}/>;
    }

    const from = stops[0].depart_date;
    const to = stops[stops.length - 1].return_date;
    const days = Math.round((utc(to).getTime() - utc(from).getTime()) / 86_400_000) + 1;

    return (
        <>
            {!isLive && <HistoricalBanner/>}
            <ReviewShell
                title={`${fmt(from, {day: "numeric", month: "long"})} to ${fmt(to, {day: "numeric", month: "long", year: "numeric"})}`}
                subtitle={`${days} days. Pick a stop to see it on the calendar.`}
                placeholder="Take two days off Jeju and add them to Busan"
                isStreaming={isStreaming}
                onApprove={() => navigate(pathname, {state: {...state, confirming: true}})}
                onRequestChanges={(feedback) => void submit(feedback)}
            >
                <div className="split">
                    <StopList stops={stops} selected={selected} onSelect={setSelected}/>
                    <TripCalendar from={from} to={to} stop={stops[selected] ?? stops[0]}/>
                </div>
            </ReviewShell>
        </>
    );
}

/* ---------- Left: one outlined card per stop ---------- */
function StopList({stops, selected, onSelect}: {
    stops: DatedLeg[];
    selected: number;
    onSelect: (index: number) => void;
}) {
    return (
        <ol className="option-list">
            {/* index in the key: Seoul appears twice */}
            {stops.map((s, i) => (
                <li key={`${s.city}-${i}`}>
                    <button className="option" aria-pressed={i === selected} onClick={() => onSelect(i)}>
                        <strong>{s.city}</strong>
                        <small>{shortRange(s.depart_date, s.return_date)}</small>
                    </button>
                </li>
            ))}
        </ol>
    );
}

/** "10–13 Oct", or "27 Oct – 1 Nov" across months */
function shortRange(from: string, to: string) {
    const end = fmt(to, {day: "numeric", month: "short"});
    return from.slice(0, 7) === to.slice(0, 7)
        ? `${fmt(from, {day: "numeric"})}–${end}`
        : `${fmt(from, {day: "numeric", month: "short"})} – ${end}`;
}

/* ---------- Right: every month the trip touches ---------- */
function TripCalendar({from, to, stop}: { from: string; to: string; stop: DatedLeg }) {
    const months: string[] = []; // "2026-10", "2026-11"
    for (const d = utc(`${from.slice(0, 7)}-01`); d <= utc(to); d.setUTCMonth(d.getUTCMonth() + 1)) {
        months.push(d.toISOString().slice(0, 7));
    }

    // ISO dates compare correctly as plain strings
    const dayClass = (iso: string) => [
        "calendar__day",
        iso >= from && iso <= to && "calendar__day--trip",
        iso >= stop.depart_date && iso <= stop.return_date && "calendar__day--selected",
        iso === stop.depart_date && "calendar__day--first",
        iso === stop.return_date && "calendar__day--last",
    ].filter(Boolean).join(" ");

    return (
        <div className="calendar">
            {months.map(month => {
                const [year, m] = month.split("-").map(Number);
                const dayCount = new Date(Date.UTC(year, m, 0)).getUTCDate();
                const firstWeekday = utc(`${month}-01`).getUTCDay(); // 0 = Sunday
                return (
                    <section key={month}>
                        <h2>{fmt(`${month}-01`, {month: "long"})}</h2>
                        <div className="calendar__grid">
                            {[..."SMTWTFS"].map((d, i) => <span key={i} aria-hidden>{d}</span>)}
                            {Array.from({length: dayCount}, (_, i) => {
                                const iso = `${month}-${String(i + 1).padStart(2, "0")}`;
                                return (
                                    <span key={iso} className={dayClass(iso)}
                                          style={i === 0 ? {gridColumnStart: firstWeekday + 1} : undefined}>
                                        {i + 1}
                                    </span>
                                );
                            })}
                        </div>
                    </section>
                );
            })}
        </div>
    );
}