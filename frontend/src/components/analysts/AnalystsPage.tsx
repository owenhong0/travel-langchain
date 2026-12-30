// src/components/analysts/AnalystsPage.tsx
import {useState} from "react";
import type {Analyst} from "../../types/orchestrator.ts";
import {composeFeedback} from "../../lib/analysts.ts";
import {ReviewShell} from "../interrupts/ReviewShell";
import "./AnalystsPage.css";

type Props = {
    analysts: Analyst[];
    isStreaming: boolean;
    onSubmit: (value: string) => void;
};

export function AnalystsPage({analysts, isStreaming, onSubmit}: Props) {
    const [openName, setOpenName] = useState(analysts[0]?.persona_name);
    const [drafts, setDrafts] = useState<Record<string, string>>({});
    const [saved, setSaved] = useState<Record<string, string>>({});

    const open = analysts.find(a => a.persona_name === openName);
    const draft = open ? drafts[open.persona_name] ?? "" : "";
    const isSaved = !!open && draft === (saved[open.persona_name] ?? "");

    // Unsaved drafts are sent too, so Next never throws away something typed.
    const send = (general = "") => {
        const notes = [
            ...Object.entries(drafts).map(([analyst, text]) => ({id: analyst, analyst, text: text.trim()})),
            {id: "general", text: general},
        ].filter(n => n.text);
        onSubmit(notes.length ? composeFeedback(notes) : "approve");
    };

    return (
        <ReviewShell
            title="Meet your travel analysts"
            subtitle="These analysts will research your trip. Open one to see what they care about."
            isStreaming={isStreaming}
            onApprove={() => send()}
            onRequestChanges={send}
        >
            <div className="split">
                <ul className="option-list">
                    {analysts.map(a => (
                        <li key={a.persona_name}>
                            <button className="option option--stacked" aria-pressed={a.persona_name === openName}
                                    onClick={() => setOpenName(a.persona_name)}>
                                <strong>{a.persona_name}{saved[a.persona_name] && " •"}</strong>
                                <small>{a.focus_area}</small>
                            </button>
                        </li>
                    ))}
                </ul>
                {open && (
                    <article className="detail">
                        <div>
                            <h2>{open.persona_name}</h2>
                            <p>{open.focus_area}</p>
                        </div>
                        <p>{open.description}</p>
                        <label>
                            Feedback for {open.persona_name}
                            <textarea className="field" rows={3} value={draft} disabled={isStreaming}
                                      onChange={(e) => setDrafts(d => ({...d, [open.persona_name]: e.target.value}))}
                                      placeholder="Don't push surf days if the spots are out of the way"/>
                        </label>
                        <button className="btn btn--small" disabled={isSaved}
                                onClick={() => setSaved(s => ({...s, [open.persona_name]: draft}))}>
                            {isSaved && draft ? "Saved" : "Save"}
                        </button>
                    </article>
                )}
            </div>
        </ReviewShell>
    );
}