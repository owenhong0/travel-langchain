// src/hooks/useTripThread.ts
import {useCallback, useEffect, useState, useRef} from "react";
import {useNavigate} from "react-router-dom";
import {ROUTE_FOR_INTERRUPT} from "../lib/interruptRoutes";
import type {InitialTripState, Interrupt} from "../types/orchestrator";
import {useStream} from "@langchain/langgraph-sdk/react";
import {fetchInterruptHistory, type InterruptHistorySnapshot} from "../lib/interruptHistory";
import {sdkClient} from "../lib/langgraphClient.ts";

/** One question the graph is waiting on. */
export type PendingInterrupt = { id: string; value: Interrupt };

// Always answer by interrupt id. Several legs or stays can wait at once, and LangGraph rejects a
// plain answer then. A plain answer can also be reused by a later question in the same run.
// Fixture ids aren't real LangGraph ids, so a single fixture answer goes through as it is.
const isGraphId = (id: string) => /^[0-9a-f]{32}$/.test(id);

const RUN_DONE = "run-done";
const TEST_MODE = import.meta.env.VITE_TEST_MODE === "true";

export function useTripThread(existingThreadId?: string) {
    const navigate = useNavigate();
    const [currentThreadId, setCurrentThreadId] = useState<string | null>(existingThreadId || null);
    const lastInterruptIdRef = useRef<string | undefined>(null);

    // New — holds the namespace-aware interrupt history from our custom endpoint.
    const [interruptHistory, setInterruptHistory] = useState<InterruptHistorySnapshot[]>([]);

    const thread = useStream({
        // apiUrl: import.meta.env.VITE_LANGGRAPH_API_URL,
        client: sdkClient,
        assistantId: "orchestrator",
        threadId: existingThreadId,
        onThreadId: (id) => setCurrentThreadId(id),
        fetchStateHistory: true,
    });

    // thread.interrupt turns into an array when several are waiting, so use thread.interrupts.
    const pending = (thread.interrupts as { id?: string; value?: unknown }[])
        .filter((i): i is PendingInterrupt => !!i.id && !!i.value);
    const current = pending[0];
    const currentType = current?.value.type;
    const currentIds = pending.map(i => i.id).sort().join(",");

    // Use SDK's built-in state management:
    // thread.messages       -> array, updates live as tokens stream in
    // thread.isLoading      -> true while a run is active
    // thread.interrupt      -> the current interrupt payload, if any
    // thread.submit(input)  -> kicks off a new run
    // thread.history        -> ThreadState[], full checkpoint list for this thread
    // thread.error          -> any streaming errors

    // New — fetches the full interrupt history from our custom backend endpoint,
    // which walks every checkpoint_ns (unlike thread.history, which only sees
    // the root namespace). Called on initial load and after resume/fork succeed.
    const refreshInterruptHistory = useCallback(async (threadId: string) => {
        try {
            const result = await fetchInterruptHistory(threadId);
            setInterruptHistory(result.snapshots);
        } catch (err) {
            console.error('[useTripThread] Failed to fetch interrupt history:', err);
        }
    }, []);

    const start = useCallback(
        async (initialState: InitialTripState) => {
            await thread.submit(initialState, {
                config: {configurable: {test_mode: TEST_MODE}},
            });
            const threadIdToUse = currentThreadId || existingThreadId;
            if (threadIdToUse) {
                await refreshInterruptHistory(threadIdToUse);
            }
        },
        [thread, currentThreadId, existingThreadId, refreshInterruptHistory]
    );

    const resume = useCallback(
        async (answer: string | object) => {
            const value = current && isGraphId(current.id) ? {[current.id]: answer} : answer;
            console.log('[useTripThread] Resuming with value:', value);
            await thread.submit(undefined, {
                command: {resume: value},
                config: {configurable: {test_mode: TEST_MODE}},
            });
            const threadIdToUse = currentThreadId || existingThreadId;
            if (threadIdToUse) {
                await refreshInterruptHistory(threadIdToUse);
            }
        },
        [thread, current, currentThreadId, existingThreadId, refreshInterruptHistory]
    );

    /** Answers several waiting questions at once: {interruptId: answer}. Unanswered ones keep waiting. */
    const resumeMany = useCallback(
        async (answers: Record<string, string>) => {
            console.log('[useTripThread] Resuming with answers:', answers);
            await thread.submit(undefined, {
                command: {resume: answers},
                config: {configurable: {test_mode: TEST_MODE}},
            });
            const threadIdToUse = currentThreadId || existingThreadId;
            if (threadIdToUse) {
                await refreshInterruptHistory(threadIdToUse);
            }
        },
        [thread, currentThreadId, existingThreadId, refreshInterruptHistory]
    );

    const forkFrom = useCallback(
        async (checkpointId: string, checkpointNs: string, value: string | object) => {
            console.log('[useTripThread] Forking from checkpoint:', checkpointId, 'ns:', checkpointNs, 'with value:', value);
            lastInterruptIdRef.current = null; // a fork can land on an interrupt we've already seen
            await thread.submit(undefined, {
                command: {resume: value},
                checkpoint: {checkpoint_id: checkpointId, checkpoint_ns: checkpointNs, checkpoint_map: undefined},
                config: {configurable: {test_mode: TEST_MODE}},
            });
            const threadIdToUse = currentThreadId || existingThreadId;
            if (threadIdToUse) {
                await refreshInterruptHistory(threadIdToUse);
            }
        },
        [thread, currentThreadId, existingThreadId, refreshInterruptHistory]
    );

    // Original — unchanged. Handles navigation based on interrupt state, only
    // navigating for NEW interrupts.
    useEffect(() => {
        if (!currentThreadId && !existingThreadId) {
            console.log('[useTripThread] No thread ID available, skipping navigation');
            return;
        }

        const threadIdToUse = currentThreadId || existingThreadId;

        console.log('[useTripThread] Navigation check:', {
            threadId: threadIdToUse,
            hasInterrupt: !!currentType,
            interruptId: currentIds,
            lastInterruptId: lastInterruptIdRef.current,
            interruptType: currentType,
            isLoading: thread.isLoading,
            messageCount: thread.messages.length
        });

        // Only navigate if this is a NEW interrupt (different ID from last seen)
        if (currentType && currentIds !== lastInterruptIdRef.current) {
            const route = ROUTE_FOR_INTERRUPT[currentType];

            console.log('[useTripThread] NEW interrupt detected:', {
                interruptId: currentIds,
                interruptType: currentType,
                route,
                previousId: lastInterruptIdRef.current
            });

            if (route && threadIdToUse) {
                const targetPath = `/trip/${threadIdToUse}/${route}`;
                console.log('[useTripThread] Navigating to NEW interrupt:', targetPath);
                navigate(targetPath);
                lastInterruptIdRef.current = currentIds;
            }
        } else if (!thread.isLoading && thread.messages.length > 0 && !currentType && lastInterruptIdRef.current !== RUN_DONE) {
            // Once per finished run, or going back to a step would bounce straight back here
            if (threadIdToUse) {
                const targetPath = `/trip/${threadIdToUse}/summary`;
                console.log('[useTripThread] Run complete, navigating to:', targetPath);
                navigate(targetPath);
                lastInterruptIdRef.current = RUN_DONE;
            }
        }
    }, [currentIds, currentType, thread.isLoading, thread.messages.length, navigate, currentThreadId, existingThreadId]);

    // New — separate effect, separate concern: fetch interrupt history once
    // the thread ID is known (covers initial load, refresh, and deep links).
    useEffect(() => {
        const threadIdToUse = currentThreadId || existingThreadId;
        if (!threadIdToUse) return;

        let cancelled = false;

        fetchInterruptHistory(threadIdToUse)
            .then((result) => {
                if (!cancelled) {
                    setInterruptHistory(result.snapshots);
                }
            })
            .catch((err) => {
                console.error('[useTripThread] Failed to fetch interrupt history:', err);
            });

        return () => {
            cancelled = true;
        };
    }, [currentThreadId, existingThreadId]);

    const errorMessage = thread.error ?
        (typeof thread.error === 'string' ? thread.error :
            typeof thread.error === 'object' && thread.error && 'message' in thread.error ?
                String(thread.error.message) : 'An error occurred') : null;

    return {
        threadId: currentThreadId || existingThreadId || null,
        interrupt: current?.value,
        pending, // every waiting question, with its id
        values: thread.values,
        interruptHistory, // new — the namespace-aware endpoint data
        runComplete: !thread.isLoading && thread.messages.length > 0 && !current,
        isStreaming: thread.isLoading,
        error: errorMessage,
        messages: thread.messages,
        start,
        resume,
        resumeMany,
        forkFrom,
        setThreadId: setCurrentThreadId
    };
}