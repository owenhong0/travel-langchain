// src/components/TripLayout.tsx
import {Outlet, useLocation} from "react-router-dom";   // added useLocation
import {useTripThreadContext} from "../hooks/useTripThreadContext";   // new line
import meadow from "../assets/journeyman/vol1/Meadow.jpeg?w=1280;1920&format=avif;webp;jpg&quality=80&as=picture";
import {ReviewTimeline} from "../context/ReviewTimeline";
import {FullBleedHero} from "./landing/FullBleedHero";
import "./TripLayout.css";

export function TripLayout() {
    const {error, interrupt, isStreaming} = useTripThreadContext();
    const {state} = useLocation();
// A failed run can leave no question waiting, so there is no step page to draw.
    const hasPage = !error || isStreaming || interrupt || state?.viewingCheckpointId;
    return (
        <div className="plan">
            <FullBleedHero image={meadow} alt="">
                <div className="plan__grid">
                    <ReviewTimeline/>
                    <main className="plan__main">
                        {error && !isStreaming && <TripError message={error}/>}
                        {hasPage && <Outlet/>}
                    </main>
                </div>
            </FullBleedHero>
        </div>
    );
}

function TripError({message}: { message: string }) {
    const tooShort = message.includes("exceeded the trip end date");
    return (
        <div role="alert" className="plan__error">
            <strong>{tooShort ? "Your stops don't fit in those dates" : "We couldn't finish this step"}</strong>
            <p>
                {tooShort
                    ? "Open Trip Dates on the left and pick a longer range, or go back and remove a stop."
                    : "Your earlier steps are saved. Open the last one on the left and press Next to try again."}
            </p>
            <details>
                <summary>Technical details</summary>
                <code>{message}</code>
            </details>
        </div>
    );
}