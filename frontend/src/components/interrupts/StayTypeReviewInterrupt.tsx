// src/components/interrupts/StayTypeReviewInterrupt.tsx  (route: stays/types)
import {useReviewInterrupt} from "../../hooks/useReviewInterrupt";
import {useTripThreadContext} from "../../hooks/useTripThreadContext";
import {shortRange} from "../../lib/tripFormat";
import type {InitialTripState} from "../../types/orchestrator";
import {HistoricalBanner} from "../HistoricalBanner";
import {ProcessingState} from "../ProcessingState";
import {ChoiceRows} from "./Pickers";
import {UnknownInterruptFallback} from "./UnknownInterruptFallback";

// Matches STAY_TYPES in lodging_graph.py
const STAY_TYPES = ["hotel", "hostel", "homestay", "apartment", "resort"];

export function StayTypeReviewInterrupt() {
    const {interrupt, isLive, isStreaming, isProcessing, submit} = useReviewInterrupt("stay_type_review");

    const values = useTripThreadContext().values as InitialTripState | undefined;

    if (isProcessing) return <ProcessingState/>;
    if (!interrupt) return <UnknownInterruptFallback/>;

    // A past step shows what was saved after it was answered
    const saved = isLive ? undefined : values?.stay_legs;

    return (
        <>
            {!isLive && <HistoricalBanner/>}
            <ChoiceRows
                title="What kind of place do you like?"
                subtitle="Pick more than one if you're open to it. Every stop starts on hotel."
                submitLabel="Find places"
                isStreaming={isStreaming}
                onSubmit={(value) => void submit(value)}
                rows={interrupt.stay_legs.map((leg, i) => ({
                    key: `${leg.city}-${i}`,
                    name: leg.city,
                    meta: shortRange(leg.check_in, leg.check_out),
                    choices: STAY_TYPES,
                    on: saved?.[i]?.stay_types_requested ?? leg.stay_types_requested,
                    suggested: leg.stay_types_requested,
                }))}
            />
        </>
    );
}