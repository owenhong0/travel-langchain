// src/components/interrupts/StayReviewInterrupt.tsx  (route: stays)
// Every stay pauses at the same time, so one page answers them all.
import {useReviewGroup} from "../../hooks/useReviewInterrupt";
import {CONFIDENCE, capital, nightsBetween, shortRange} from "../../lib/tripFormat";
import type {StayLeg, StayOption} from "../../types/orchestrator";
import {HistoricalBanner} from "../HistoricalBanner";
import {ProcessingState} from "../ProcessingState";
import {OptionPicker, type PickerOption} from "./Pickers";
import {UnknownInterruptFallback} from "./UnknownInterruptFallback";

const KIND: Record<string, string> = {
    international_chain: "chain", local_chain: "local chain", boutique: "boutique",
    independent_local: "independent", vacation_rental: "vacation rental",
};

function toOption(o: StayOption): PickerOption {
    const points = o.points_value?.percent_bookable_with_points;
    return {
        name: o.name,
        meta: capital([o.area, o.type, KIND[o.brand_classification], o.rating && `rated ${o.rating}`,
            points && `${points} of nights bookable with points`].filter(Boolean).join(", ")),
        price: o.price_per_night_usd != null ? `$${Math.round(o.price_per_night_usd)} a night` : o.price_estimate || "No price found",
        trust: o.price_estimate ? CONFIDENCE[o.confidence] ?? "Price not confirmed" : "Check on their site",
        url: o.booking_url,
        short: o.name,
    };
}

export function StayReviewInterrupt() {
    const {items, values, isLive, isStreaming, isProcessing, submit} = useReviewGroup("stay_review");

    if (isProcessing) return <ProcessingState/>;
    if (!items.length) return <UnknownInterruptFallback/>;

    const finished = (values?.finalized_stays ?? []) as (StayLeg & { selected: StayOption | null })[];

    const rows = items.map(({id, value}, i) => {
        const leg = value.leg;
        const done = finished.find(f => f.city === leg?.city && f.check_in === leg.check_in);
        const chosen = value.options.findIndex(o => o.name === done?.selected?.name);
        const nights = leg ? nightsBetween(leg.check_in, leg.check_out) : 0;
        return {
            sort: leg?.check_in ?? String(i),
            id,
            key: leg ? `${leg.city}-${leg.check_in}` : `stay-${i}`,
            name: leg?.city ?? value.message.split(":")[0],
            when: leg ? `${shortRange(leg.check_in, leg.check_out)}, ${nights} ${nights === 1 ? "night" : "nights"}` : "",
            reason: value.recommendation_reasoning,
            options: value.options.map(toOption),
            chosen: !isLive && chosen > -1 ? chosen : undefined,
        };
    }).sort((a, b) => a.sort.localeCompare(b.sort)); // they arrive in any order

    return (
        <>
            {!isLive && <HistoricalBanner/>}
            <OptionPicker title="Where you'll sleep" noun="stay" items={rows} readOnly={!isLive}
                          isStreaming={isStreaming} placeholder="Closer to the beach, under $90 a night"
                          submitLabel="See the full trip" onSubmit={(answers) => void submit(answers)}/>
        </>
    );
}