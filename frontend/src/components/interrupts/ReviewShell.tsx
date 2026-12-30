// src/components/interrupts/ReviewShell.tsx
import {type ReactNode, useState} from "react";
import {ProcessingState} from "../ProcessingState";

type ReviewShellProps = {
    title: string;
    subtitle?: string;
    placeholder?: string;
    children: ReactNode;
    onApprove: () => void;
    onRequestChanges: (feedback: string) => void;
    isStreaming: boolean;
    isProcessing?: boolean;
};

export function ReviewShell({title, subtitle, placeholder = "Describe what you'd like changed", children, onApprove, onRequestChanges, isStreaming, isProcessing}: ReviewShellProps) {    const [feedback, setFeedback] = useState("");
    const note = feedback.trim();

    if (isStreaming || isProcessing) {
        return (
            <section className="step-panel">
                <h1 className="step-panel__title">{title}</h1>
                <ProcessingState/>
            </section>
        );
    }

    return (
        <section className="step-panel">
            <header>
                <h1 className="step-panel__title">{title}</h1>
                {subtitle && <p className="step-panel__subtitle">{subtitle}</p>}
            </header>
            <div className="step-panel__body">{children}</div>
            <form className="change-bar" style={{flex: "none"}} onSubmit={(e) => {
                e.preventDefault();
                if (note) onRequestChanges(note);
                else onApprove();
            }}>
                <label className="change-bar__field">
                    <span>Anything to change?</span>
                    <input className="field" value={feedback} onChange={(e) => setFeedback(e.target.value)}
                           placeholder={placeholder}/>
                </label>
                <button className="btn btn--solid">{note ? "Send changes" : "Next"}</button>
            </form>
        </section>
    );
}