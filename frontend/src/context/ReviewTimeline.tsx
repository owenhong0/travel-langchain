// src/context/ReviewTimeline.tsx
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { useTripThreadContext } from "../hooks/useTripThreadContext.ts";
import type { Interrupt } from "../types/orchestrator.ts";
import { ROUTE_FOR_INTERRUPT } from "../lib/interruptRoutes.ts";

interface LocationState {
  viewingCheckpointId?: string;
  confirming?: boolean;
}

interface TimelineStep {
  checkpointId: string;
  type: Interrupt["type"];
  route: string;
  isHead: boolean;
  isActive: boolean;
  status: "completed" | "current" | "pending";
}

const INTERRUPT_LABELS: Record<Interrupt["type"], string> = {
  human_feedback: "Travel Analysts",
  review_destinations: "Review Destinations",
  order_review: "Order Destinations",
  start_date_request: "Trip Dates",
  date_review: "Review Itinerary",
  loyalty_programmes_request: "Hotel Points",
  home_context_request: "Home City",
  transport_mode_review: "Ways to Travel",
  leg_transport_review: "Choose Transport",
  stay_type_review: "Type of Stay",
  stay_review: "Choose Stays",
};

// Every leg (or stay) is its own interrupt, but they share one page, so they get one link.
const GROUPED: string[] = ["leg_transport_review", "stay_review"];

export function ReviewTimeline() {
  const { interruptHistory, isStreaming, interrupt } = useTripThreadContext();
  const { threadId } = useParams<{ threadId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const isConfirming = (location.state as LocationState | null)?.confirming;
  const currentViewingId = (location.state as LocationState | null)?.viewingCheckpointId;

  // checkpoint_id is ULID-based, so a lexical sort is also a chronological sort.
  const sortedHistory = [...interruptHistory].sort((a, b) =>
    a.checkpoint_id.localeCompare(b.checkpoint_id)
  );

  const allSteps: TimelineStep[] = sortedHistory.map((entry, index) => {
    const isLastEntry = index === sortedHistory.length - 1;
    // The most recent checkpoint is "current" only if its type still matches
    // the live interrupt — guards against a stale last-entry right after a
    // resume, before the next fetch has caught up.
    const isHead = isLastEntry && entry.interrupt_type === interrupt?.type;
    const isActive = isHead ? !currentViewingId : entry.checkpoint_id === currentViewingId;
    const status: TimelineStep["status"] = isHead && isStreaming ? "current" : "completed";

    return {
      checkpointId: entry.checkpoint_id,
      type: entry.interrupt_type as Interrupt["type"],
      route: ROUTE_FOR_INTERRUPT[entry.interrupt_type as keyof typeof ROUTE_FOR_INTERRUPT],
      isHead,
      isActive,
      status,
    };
  });

  const timelineSteps = allSteps.reduce<TimelineStep[]>((steps, step) => {
    const last = steps[steps.length - 1];
    if (last && last.type === step.type && GROUPED.includes(step.type)) {
      steps[steps.length - 1] = { ...step, isActive: step.isActive || last.isActive };
    } else {
      steps.push(step);
    }
    return steps;
  }, []);

  const handleStepClick = (step: TimelineStep) => {
    if (!threadId) return;
    navigate(`/trip/${threadId}/${step.route}`, {
      state: step.isHead
        ? undefined
        : { viewingCheckpointId: step.checkpointId, viewingInterruptType: step.type },
    });
  };

  return (
    <aside className="step-nav">
      <p className="step-nav__brand">Journeyman</p>
      <nav aria-label="Trip progress">
        <ol className="step-nav__list">
          {timelineSteps.map((step) => (
            <li
              key={`${step.checkpointId}-${step.type}`}
              className={step.type === "loyalty_programmes_request" ? "step-nav__section" : undefined}
            >
              <button
                type="button"
                className="step-nav__link text-button"
                onClick={() => handleStepClick(step)}
                aria-current={step.isActive ? "step" : undefined}
              >
                {INTERRUPT_LABELS[step.type] || step.type}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      {isConfirming && <p className="step-nav__hint">Want to change something? Go back to any step.</p>}
      <p className="step-nav__folio">No. 1</p>
    </aside>
  );
}