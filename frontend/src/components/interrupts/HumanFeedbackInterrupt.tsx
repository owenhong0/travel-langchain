// src/components/interrupts/HumanFeedbackInterrupt.tsx  (route: analysts)
import {useReviewInterrupt} from "../../hooks/useReviewInterrupt";
import {normalizeAnalyst} from "../../lib/analysts";
import {AnalystsPage} from "../analysts/AnalystsPage.tsx";
import {HistoricalBanner} from "../HistoricalBanner";
import {ProcessingState} from "../ProcessingState";
import {UnknownInterruptFallback} from "./UnknownInterruptFallback";

export function HumanFeedbackInterrupt() {
    const {interrupt, isLive, isStreaming, isProcessing, submit} = useReviewInterrupt("human_feedback");

    if (isProcessing) return <ProcessingState/>;
    if (!interrupt) return <UnknownInterruptFallback/>;

    const analysts = interrupt.analysts.map(normalizeAnalyst);
    return (
        <>
            {!isLive && <HistoricalBanner/>}
            {/* key = analyst names → a regenerated panel remounts with empty feedback */}
            <AnalystsPage
                key={analysts.map(a => a.persona_name).join("|")}
                analysts={analysts}
                isStreaming={isStreaming}
                onSubmit={(value) => void submit(value)}
            />
        </>
    );
}