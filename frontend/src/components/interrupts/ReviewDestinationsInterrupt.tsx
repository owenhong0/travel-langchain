// src/components/interrupts/ReviewDestinationsInterrupt.tsx  (route: destinations/review)
import {useState} from "react";
import {useReviewInterrupt} from "../../hooks/useReviewInterrupt";
import {HistoricalBanner} from "../HistoricalBanner";
import {ProcessingState} from "../ProcessingState";
import {ReviewShell} from "./ReviewShell";
import {UnknownInterruptFallback} from "./UnknownInterruptFallback";
import type {DestinationCandidate} from "../../types/orchestrator";

export function ReviewDestinationsInterrupt() {
    const {interrupt, isLive, isStreaming, isProcessing, submit} = useReviewInterrupt("review_destinations");

    if (isProcessing) return <ProcessingState/>;
    if (!interrupt) return <UnknownInterruptFallback/>;

    const places = interrupt.destination_candidates;
    return (
        <>
            {!isLive && <HistoricalBanner/>}
            {/* key = city names → a new list starts with nothing removed */}
            <Destinations key={places.map(p => p.city).join("|")} places={places}
                          isStreaming={isStreaming} onSubmit={(value) => void submit(value)}/>
        </>
    );
}

const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];

/** Matches parse_review_response() in trip_info_graph.py. */
function toResume(places: DestinationCandidate[], removed: Set<number>, note: string) {
    if (note) {
        // The prefix matters: a bare "Jeju" would be parsed as "keep only Jeju".
        const drop = [...removed].map(i => places[i].city).join(" and ");
        return `Changes requested: ${drop ? `leave out ${drop}. ` : ""}${note}`;
    }
    if (removed.size === 0) return "approve";
    return places.map((_, i) => i).filter(i => !removed.has(i)).join(","); // indices to keep
}

function Destinations({places, isStreaming, onSubmit}: {
    places: DestinationCandidate[];
    isStreaming: boolean;
    onSubmit: (value: string) => void;
}) {
    const [removed, setRemoved] = useState<Set<number>>(new Set());
    const [expanded, setExpanded] = useState<number | null>(null);

    const toggle = (i: number) => setRemoved(prev => {
        const next = new Set(prev);
        if (!next.delete(i)) next.add(i);
        return next;
    });
    const kept = places.length - removed.size;
    const countries = [...new Set(places.map(p => p.country))];

    return (
        <ReviewShell
            title={`${WORDS[places.length] ?? places.length} ${places.length === 1 ? "place" : "places"} in ${new Intl.ListFormat("en").format(countries)}`}
            subtitle={`You're keeping ${kept} of ${places.length}. Drop any you don't want before moving on.`}
            placeholder="Add someone who knows Korean food"
            isStreaming={isStreaming}
            onApprove={() => onSubmit(toResume(places, removed, ""))}
            onRequestChanges={(note) => onSubmit(toResume(places, removed, note))}
        >
            <ul className="rows">
                {places.map((p, i) => (
                    <li key={p.city} className={removed.has(i) ? "row row--place row--removed" : "row row--place"}>
                        <div>
                            <h2>{p.city}</h2>
                            <small>
                                {p.recommended_duration_days_min}–{p.recommended_duration_days_max} days
                                {p.requires_flight_or_ferry && ", by flight or ferry"}
                            </small>
                        </div>
                        <div>
                            <button className={expanded === i ? "clamp clamp--open text-button" : "clamp text-button"}
                                    style={{textAlign: "left"}} aria-expanded={expanded === i}
                                    onClick={() => setExpanded(expanded === i ? null : i)}>
                                {p.rationale}
                            </button>
                            <small>Best: {p.recommended_season}</small>
                        </div>
                        <button className={removed.has(i) ? "btn btn--small" : "btn btn--small btn--solid"}
                                disabled={!removed.has(i) && kept === 1} onClick={() => toggle(i)}>
                            {removed.has(i) ? "Keep" : "Remove"}
                        </button>
                    </li>
                ))}
            </ul>
        </ReviewShell>
    );
}