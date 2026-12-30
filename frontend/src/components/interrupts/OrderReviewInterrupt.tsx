// src/components/interrupts/OrderReviewInterrupt.tsx  (route: destinations/order)
import {useReviewInterrupt} from "../../hooks/useReviewInterrupt";
import {HistoricalBanner} from "../HistoricalBanner";
import {ProcessingState} from "../ProcessingState";
import {ReviewShell} from "./ReviewShell";
import {UnknownInterruptFallback} from "./UnknownInterruptFallback";

const SUFFIX: Record<string, string> = {one: "st", two: "nd", few: "rd", other: "th"};
const rules = new Intl.PluralRules("en", {type: "ordinal"});
const ordinal = (n: number) => `${n}${SUFFIX[rules.select(n)]}`;

export function OrderReviewInterrupt() {
    const {interrupt, isLive, isStreaming, isProcessing, submit} = useReviewInterrupt("order_review");

    if (isProcessing) return <ProcessingState/>;
    if (!interrupt) return <UnknownInterruptFallback/>;

    const stops = interrupt.ordered_destinations;
    const first = stops[0]?.city, last = stops.at(-1)?.city;

    return (
        <>
            {!isLive && <HistoricalBanner/>}
            <ReviewShell
                title="The order that makes sense"
                subtitle={`${stops.length} stops, ${first === last
                    ? `starting and finishing in ${first}` : `from ${first} to ${last}`} for the flights.`}
                placeholder="Put Jeju before Busan"
                isStreaming={isStreaming}
                onApprove={() => void submit("approve")}
                onRequestChanges={(feedback) => void submit(feedback)}
            >
                <ol className="rows">
                    {/* index in the key: the gateway city can appear twice */}
                    {stops.map((s, i) => (
                        <li key={`${s.city}-${i}`} className="row row--order">
                            <span className="row__ordinal">{ordinal(i + 1)}</span>
                            <div>
                                <h2>{s.city}</h2>
                                <small>{s.purpose}</small>
                            </div>
                            <small>
                                {s.recommended_duration_days.replace("-", "–")} days
                                {s.is_international_gateway && <><br/>International gateway</>}
                                {s.requires_flight_or_ferry && <><br/>Flight or ferry</>}
                            </small>
                        </li>
                    ))}
                </ol>
            </ReviewShell>
        </>
    );
}