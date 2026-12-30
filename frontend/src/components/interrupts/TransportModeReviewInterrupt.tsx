// src/components/interrupts/TransportModeReviewInterrupt.tsx  (route: transport)
import {useReviewInterrupt} from "../../hooks/useReviewInterrupt";
import {useTripThreadContext} from "../../hooks/useTripThreadContext";
import {shortDay} from "../../lib/tripFormat";
import type {InitialTripState, TransportLeg} from "../../types/orchestrator";
import {HistoricalBanner} from "../HistoricalBanner";
import {ProcessingState} from "../ProcessingState";
import {ChoiceRows} from "./Pickers";
import {UnknownInterruptFallback} from "./UnknownInterruptFallback";

/** Only offer what could work: no trains to an island, no driving abroad. */
function possibleModes(leg: TransportLeg) {
    if (leg.modes_requested.includes("ferry")) return ["flight", "ferry"];
    if (leg.origin_country !== leg.destination_country) return ["flight"];
    return ["train", "bus", "car", "flight"];
}

export function TransportModeReviewInterrupt() {
    const {interrupt, isLive, isStreaming, isProcessing, submit} = useReviewInterrupt("transport_mode_review");

    const values = useTripThreadContext().values as InitialTripState | undefined;

    if (isProcessing) return <ProcessingState/>;
    if (!interrupt) return <UnknownInterruptFallback/>;

    // A past step shows what was saved after it was answered
    const saved = isLive ? undefined : values?.legs;

    return (
        <>
            {!isLive && <HistoricalBanner/>}
            <ChoiceRows
                title="How do you want to get around?"
                subtitle="We'll only search the ones that are filled in. Each trip needs at least one."
                submitLabel="Find routes"
                isStreaming={isStreaming}
                onSubmit={(value) => void submit(value)}
                rows={interrupt.legs.map((leg, i) => ({
                    key: `${leg.origin}-${leg.destination}-${i}`,
                    name: `${leg.origin} to ${leg.destination}`,
                    meta: shortDay(leg.depart_date)
                        + (leg.distance_miles ? `, ${Math.round(leg.distance_miles).toLocaleString("en-US")} miles` : ""),
                    choices: possibleModes(leg),
                    on: saved?.[i]?.modes_requested ?? leg.modes_requested,
                    suggested: leg.modes_requested,
                }))}
            />
        </>
    );
}