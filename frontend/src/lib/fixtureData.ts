// src/lib/fixtureData.ts
import type { TripThreadState } from "../types/orchestrator";
import type { InterruptHistorySnapshot } from "./interruptHistory";

const files = import.meta.glob<TripThreadState>("../fixtures/*.json", { eager: true, import: "default" });
const COMPLETED = "completed_trip";
const base = files[`../fixtures/${COMPLETED}.json`];

// Interrupt fixtures, oldest → newest (build-fixtures gives them ascending checkpoint ids).
const recorded = Object.values(files)
  .filter((f) => f.interrupts.length > 0)
  .sort((a, b) => a.checkpoint.checkpoint_id.localeCompare(b.checkpoint.checkpoint_id));

// The backend asks about every leg (and every stay) at once, but they were recorded one per file.
// Join each run of them into a single step, and add the `leg` that the backend sends with each.
const GROUPED: Record<string, "legs" | "stay_legs"> = { leg_transport_review: "legs", stay_review: "stay_legs" };
const steps = recorded.reduce<TripThreadState[]>((joined, file) => {
  const type = file.interrupts[0].value.type;
  const legsKey = GROUPED[type];
  if (!legsKey) return [...joined, file];
  const last = joined[joined.length - 1];
  const group = last?.interrupts[0].value.type === type ? last : null;
  const leg = base.values[legsKey][group?.interrupts.length ?? 0];
  const pending = { ...file.interrupts[0], value: { ...file.interrupts[0].value, leg } } as typeof file.interrupts[number];
  const interrupts = [...(group?.interrupts ?? []), pending];
  // Ends on the last file's checkpoint and starts from the first one's parent, so the history stays linked.
  const parent_checkpoint = (group ?? file).parent_checkpoint;
  const merged = { ...file, parent_checkpoint, interrupts, tasks: [{ ...file.tasks[0], interrupts }] } as TripThreadState;
  return group ? [...joined.slice(0, -1), merged] : [...joined, merged];
}, []);

// The finished trip is the last state. It gets a message so useTripThread's "run complete"
// check (messages.length > 0 and no interrupt) navigates to /summary, and it chains onto the
// last interrupt so the history stays one branch.
const finished: TripThreadState = {
  ...base,
  values: { ...base.values, messages: [{ id: "fixture-final", type: "ai", content: "Trip finalized." }] },
  parent_checkpoint: steps[steps.length - 1]?.checkpoint ?? null,
};

const sequence: TripThreadState[] = [...steps, finished];

export const fixtureName: string = import.meta.env.VITE_FIXTURE ?? COMPLETED;
const start = files[`../fixtures/${fixtureName}.json`];
if (!start) throw new Error(`[fixtureData] No fixture "${fixtureName}". Found: ${Object.keys(files).join(", ")}`);
const startIdx = fixtureName === COMPLETED
  ? sequence.length - 1
  : sequence.findIndex((s) => s.interrupts[0]?.value.type === start.interrupts[0]?.value.type);
if (startIdx === -1) throw new Error(`[fixtureData] "${fixtureName}" has no pending interrupt`);

let cursor = startIdx;
let picked: { start: string; end: string } | null = null; // dates typed on Trip Dates

export const reset = () => { cursor = startIdx; picked = null; };

const DAY = 86_400_000;
const datesIdx = sequence.findIndex((s) => s.interrupts[0]?.value.type === "start_date_request");

// Fixtures have fixed dates. Move every trip date after the Trip Dates step to the typed start.
// Only the start moves: refitting the stops to a new length is the backend's job.
function withPickedDates(state: TripThreadState, index: number): TripThreadState {
  const original = state.values.trip_start_date;
  if (!picked || !original || index <= datesIdx) return state;
  const from = Date.parse(original);
  const shift = Date.parse(picked.start) - from;
  const moved = JSON.stringify(state).replace(/\b20\d\d-\d\d-\d\d/g, (iso) => {
    const time = Date.parse(iso);
    const isTripDate = Math.abs(time - from) < 60 * DAY; // leave unrelated dates alone
    return isTripDate ? new Date(time + shift).toISOString().slice(0, 10) : iso;
  });
  const next = JSON.parse(moved) as TripThreadState;
  next.values.trip_end_date = picked.end;
  return next;
}

export const currentState = () => withPickedDates(sequence[cursor], cursor);
export const historyStates = () => sequence.slice(0, cursor + 1).map(withPickedDates); // oldest → newest

// A resume moves one step on. A fork from an earlier checkpoint rewinds to it, then moves on.
export function advance(fromCheckpointId?: string, resume?: unknown) {
  const from = fromCheckpointId
    ? sequence.findIndex((s) => s.checkpoint.checkpoint_id === fromCheckpointId)
    : cursor;
  // "Search again" answers only some of the pending questions, so the step stays open.
  const pending = sequence[from === -1 ? cursor : from].interrupts.length;
  if (pending > 1 && typeof resume === "object" && resume && Object.keys(resume).length < pending) return;
  if ((from === -1 ? cursor : from) === datesIdx && typeof resume === "string") {
    const [start, end] = resume.split(",").map((d) => d.trim());
    if (start && end) picked = { start, end };
  }
  cursor = Math.min((from === -1 ? cursor : from) + 1, sequence.length - 1);
}

export const historySnapshots = (): InterruptHistorySnapshot[] =>
  historyStates().flatMap((s) =>
    s.interrupts.map((pending) => ({
      interrupt_type: pending.value.type,
      checkpoint_ns: s.checkpoint.checkpoint_ns,
      checkpoint_id: s.checkpoint.checkpoint_id,
      next: s.next,
      values: s.values,
      interrupt_value: pending.value,
    })));