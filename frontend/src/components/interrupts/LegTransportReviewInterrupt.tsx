// src/components/interrupts/LegTransportReviewInterrupt.tsx  (route: transport/options)
// Every leg pauses at the same time, so one page answers them all.
import {useReviewGroup} from "../../hooks/useReviewInterrupt";
import {CONFIDENCE, capital, duration, price, shortDay} from "../../lib/tripFormat";
import type {TransportLeg, TransportOption} from "../../types/orchestrator";
import {HistoricalBanner} from "../HistoricalBanner";
import {ProcessingState} from "../ProcessingState";
import {OptionPicker, type PickerOption} from "./Pickers";
import {UnknownInterruptFallback} from "./UnknownInterruptFallback";

function toOption(o: TransportOption): PickerOption {
    const route = o.segments?.map(s => capital(s.mode)).join(" then ");
    const mode = route || capital(o.mode);
    return {
        name: [mode, o.provider].filter(Boolean).join(", "),
        meta: [duration(o.duration), o.transfer_note].filter(Boolean).join(". ") || "Time not known",
        price: price(o.price_estimate),
        trust: CONFIDENCE[o.confidence ?? "unverified"],
        url: o.booking_url,
        short: `${mode}, ${price(o.price_estimate)}`,
    };
}

export function LegTransportReviewInterrupt() {
    const {items, values, isLive, isStreaming, isProcessing, submit} = useReviewGroup("leg_transport_review");

    if (isProcessing) return <ProcessingState/>;
    if (!items.length) return <UnknownInterruptFallback/>;

    const finished = (values?.finalized_legs ?? []) as (TransportLeg & { selected: TransportOption | null })[];

    const rows = items.map(({id, value}, i) => {
        const leg = value.leg;
        const done = finished.find(f => f.origin === leg?.origin && f.destination === leg.destination && f.depart_date === leg.depart_date);
        const chosen = value.options.findIndex(o => o.provider === done?.selected?.provider && o.price_estimate === done?.selected?.price_estimate);
        return {
            sort: leg?.depart_date ?? String(i),
            id,
            key: leg ? `${leg.origin}-${leg.destination}-${leg.depart_date}` : `leg-${i}`,
            name: leg ? `${leg.origin} to ${leg.destination}` : value.message.split(":")[0].replace("→", "to"),
            when: leg ? shortDay(leg.depart_date)
                + (leg.distance_miles ? `, ${Math.round(leg.distance_miles).toLocaleString("en-US")} miles` : "") : "",
            reason: value.recommendation_reasoning,
            options: value.options.filter(o => !o.unresolved).map(toOption),
            chosen: !isLive && chosen > -1 ? chosen : undefined,
        };
    }).sort((a, b) => a.sort.localeCompare(b.sort)); // they arrive in any order

    return (
        <>
            {!isLive && <HistoricalBanner/>}
            <OptionPicker title="Getting from place to place" noun="trip" items={rows} readOnly={!isLive}
                          isStreaming={isStreaming} placeholder="Leave after 9am, and no transfers"
                          submitLabel="Next to stays" onSubmit={(answers) => void submit(answers)}/>
        </>
    );
}