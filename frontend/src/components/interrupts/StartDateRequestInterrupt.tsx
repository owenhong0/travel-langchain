// src/components/interrupts/StartDateRequestInterrupt.tsx  (route: dates/range)
import {useState} from "react";
import {useReviewInterrupt} from "../../hooks/useReviewInterrupt";
import {HistoricalBanner} from "../HistoricalBanner";
import {ProcessingState} from "../ProcessingState";
import {UnknownInterruptFallback} from "./UnknownInterruptFallback";
import {useLocation} from "react-router-dom";
import {useTripThreadContext} from "../../hooks/useTripThreadContext";
import type {InterruptHistorySnapshot} from "../../lib/interruptHistory";
import type {InitialTripState} from "../../types/orchestrator";

/** This checkpoint was saved before the answer, so the dates are in the steps that follow it. */
function findSavedDates(history: InterruptHistorySnapshot[], checkpointId?: string) {
    if (!checkpointId) return undefined;
    const later = history
        .filter(s => s.checkpoint_id > checkpointId) // ids sort by time
        .sort((a, b) => a.checkpoint_id.localeCompare(b.checkpoint_id));
    // Stop at the next time dates were asked for: anything past that is a different answer.
    const nextAsk = later.findIndex(s => s.interrupt_type === "start_date_request");
    return later
        .slice(0, nextAsk === -1 ? undefined : nextAsk)
        .map(s => s.values as InitialTripState)
        .findLast(v => v?.trip_start_date);
}

export function StartDateRequestInterrupt() {
    const [editedStart, setStart] = useState<string | null>(null);
    const [editedEnd, setEnd] = useState<string | null>(null);
    const {interruptHistory} = useTripThreadContext();
    const {state} = useLocation();
    const {interrupt, isLive, isStreaming, isProcessing, submit} = useReviewInterrupt("start_date_request");

    if (isProcessing) return <ProcessingState/>;
    if (!interrupt) return <UnknownInterruptFallback/>;

    const saved = findSavedDates(interruptHistory, state?.viewingCheckpointId);
    const start = editedStart ?? saved?.trip_start_date ?? "";
    const end = editedEnd ?? saved?.trip_end_date ?? "";
    const ready = start && end && end >= start; // ISO strings compare correctly

    return (
        <>
            {!isLive && <HistoricalBanner/>}
            <section className="step-panel step-panel--compact">
                <header>
                    <h1 className="step-panel__title">When can you go?</h1>
                    <p className="step-panel__subtitle">
                        The earliest you can leave and the latest you need to be home. We'll fit the stops in between.
                    </p>
                </header>
                <div className="date-fields">
                    <label>Start date
                        <input className="field" type="date" value={start} max={end || undefined}
                               disabled={isStreaming} onChange={(e) => setStart(e.target.value)}/>
                    </label>
                    <label>End date
                        <input className="field" type="date" value={end} min={start || undefined}
                               disabled={isStreaming} onChange={(e) => setEnd(e.target.value)}/>
                    </label>
                </div>
                <footer className="step-panel__footer">
                    <button className="btn btn--solid" disabled={!ready || isStreaming}
                            onClick={() => void submit(`${start}, ${end}`)}>
                        {isStreaming ? "Working…" : "Next"}
                    </button>
                </footer>
            </section>
        </>
    );
}