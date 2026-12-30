// src/components/interrupts/LoyaltyProgrammesRequestInterrupt.tsx  (route: loyalty)
import {type FormEvent, useState} from "react";
import {useReviewInterrupt} from "../../hooks/useReviewInterrupt";
import {useTripThreadContext} from "../../hooks/useTripThreadContext";
import {HistoricalBanner} from "../HistoricalBanner";
import {ProcessingState} from "../ProcessingState";
import {UnknownInterruptFallback} from "./UnknownInterruptFallback";

// The programs lodging_graph.py can look up (CHAIN_PROGRAM_ALIASES). Anything typed in the box is
// saved with the trip, but isn't searched until it's added there.
const PROGRAMS = ["Marriott Bonvoy", "World of Hyatt", "IHG One Rewards", "Hilton Honors"];

export function LoyaltyProgrammesRequestInterrupt() {
    const [edited, setEdited] = useState<string[] | null>(null);
    const [editedOther, setOther] = useState<string | null>(null);
    const {interrupt, isLive, isStreaming, isProcessing, submit} = useReviewInterrupt("loyalty_programmes_request");
    const {values} = useTripThreadContext();

    if (isProcessing) return <ProcessingState/>;
    if (!interrupt) return <UnknownInterruptFallback/>;

    // A past step shows what was saved after it was answered
    const saved = isLive ? [] : (values?.loyalty_programmes as string[] | undefined) ?? [];
    const picked = edited ?? saved.filter(p => PROGRAMS.includes(p));
    const other = editedOther ?? saved.filter(p => !PROGRAMS.includes(p)).join(", ");
    const toggle = (name: string) =>
        setEdited(picked.includes(name) ? picked.filter(p => p !== name) : [...picked, name]);

    const answer = [...picked, other.trim()].filter(Boolean).join(", ");

    const send = (e: FormEvent) => {
        e.preventDefault();
        // collect_loyalty_programmes() splits on commas
        void submit(answer || "skip");
    };

    return (
        <>
            {!isLive && <HistoricalBanner/>}
            <section className="step-panel">
                <header>
                    <h1 className="step-panel__title">Do you collect hotel points?</h1>
                    <p className="step-panel__subtitle">
                        Pick any you have, and we'll check which hotels take them. If you don't, skip this.
                    </p>
                </header>
                <div className="toggle-group" style={{justifyContent: "flex-start"}} role="group" aria-label="Hotel programs">
                    {PROGRAMS.map(name => (
                        <button key={name} type="button" className="toggle" aria-pressed={picked.includes(name)}
                                disabled={isStreaming} onClick={() => toggle(name)}>{name}</button>
                    ))}
                </div>
                <form className="change-bar" style={{flex: "none", marginTop: "auto"}} onSubmit={send}>
                    <label className="change-bar__field">
                        <span>Something else?</span>
                        <input className="field" value={other} disabled={isStreaming}
                               onChange={(e) => setOther(e.target.value)}
                               placeholder="Accor Live Limitless, Wyndham Rewards"/>
                    </label>
                    <button className="btn btn--solid" disabled={isStreaming}>
                        {isStreaming ? "Working…" : answer ? "Next" : "Skip"}
                    </button>
                </form>
            </section>
        </>
    );
}