// src/components/interrupts/HomeContextRequestInterrupt.tsx  (route: home-context)
import {type FormEvent, useState} from "react";
import {useReviewInterrupt} from "../../hooks/useReviewInterrupt";
import {useTripThreadContext} from "../../hooks/useTripThreadContext";
import {fmtDate} from "../../lib/tripFormat";
import type {InitialTripState} from "../../types/orchestrator";
import {HistoricalBanner} from "../HistoricalBanner";
import {ProcessingState} from "../ProcessingState";
import {UnknownInterruptFallback} from "./UnknownInterruptFallback";

export function HomeContextRequestInterrupt() {
    const [editedHome, setHome] = useState<string | null>(null);
    const [editedBack, setBack] = useState<string | null>(null);
    const [editedOther, setOther] = useState<boolean | null>(null);
    const {interrupt, isLive, isStreaming, isProcessing, submit} = useReviewInterrupt("home_context_request");
    const values = useTripThreadContext().values as InitialTripState | undefined;

    if (isProcessing) return <ProcessingState/>;
    if (!interrupt) return <UnknownInterruptFallback/>;

    // A past step shows what was saved after it was answered
    const saved = isLive ? undefined : values;
    const home = editedHome ?? saved?.home_city ?? "";
    const savedBack = saved?.return_city && saved.return_city !== saved.home_city ? saved.return_city : "";
    const back = editedBack ?? savedBack;
    const isOther = editedOther ?? !!savedBack;

    const stops = values?.dated_itinerary ?? [];
    const on = (iso?: string) => iso ? ` on ${fmtDate(iso, {day: "numeric", month: "long"})}` : "";
    const ready = home.trim() && (!isOther || back.trim());

    const send = (e: FormEvent) => {
        e.preventDefault();
        // request_home_context() splits on "->"
        if (ready) void submit(isOther ? `${home.trim()} -> ${back.trim()}` : home.trim());
    };

    return (
        <>
            {!isLive && <HistoricalBanner/>}
            <form className="step-panel" onSubmit={send}>
                <header>
                    <h1 className="step-panel__title">Where are you leaving from?</h1>
                    <p className="step-panel__subtitle">
                        You need to be in {interrupt.first_stop}{on(stops[0]?.depart_date)}, and you
                        leave {interrupt.last_stop}{on(stops.at(-1)?.return_date)}. We'll find the flights at both ends.
                    </p>
                </header>
                <div className="date-fields">
                    <label>Home city
                        <input className="field" value={home} placeholder="Boston" disabled={isStreaming}
                               onChange={(e) => setHome(e.target.value)}/>
                    </label>
                    {isOther && <label>Coming home to
                        <input className="field" value={back} placeholder="New York" disabled={isStreaming}
                               onChange={(e) => setBack(e.target.value)}/>
                    </label>}
                </div>
                <label className="check">
                    <input type="checkbox" checked={isOther} disabled={isStreaming}
                           onChange={(e) => setOther(e.target.checked)}/>
                    I'm coming home to a different city
                </label>
                <footer className="step-panel__footer">
                    <button className="btn btn--solid" disabled={!ready || isStreaming}>
                        {isStreaming ? "Working…" : "Next"}
                    </button>
                </footer>
            </form>
        </>
    );
}