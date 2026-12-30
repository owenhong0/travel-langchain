// src/components/interrupts/Pickers.tsx
// ChoiceRows:   one row per leg or stop with on/off buttons (Ways to Travel, Type of Stay)
// OptionPicker: list on the left, options on the right       (Choose Transport, Choose Stays)
import {useState} from "react";
import {ProcessingState} from "../ProcessingState";

export type ChoiceRow = { key: string; name: string; meta: string; choices: string[]; on: string[]; suggested: string[] };

/** Submits "approve" when it all matches the suggestions, else "1: train,bus | 3: car" (row index: choices). */
export function ChoiceRows({title, subtitle, rows, submitLabel, isStreaming, onSubmit}: {
    title: string;
    subtitle: string;
    rows: ChoiceRow[];
    submitLabel: string;
    isStreaming: boolean;
    onSubmit: (value: string) => void;
}) {
    const [edits, setEdits] = useState<Record<number, string[]>>({});

    const toggle = (row: ChoiceRow, i: number, choice: string) => {
        const current = edits[i] ?? row.on;
        const next = current.includes(choice) ? current.filter(c => c !== choice) : [...current, choice];
        if (next.length) setEdits({...edits, [i]: next}); // every row keeps at least one
    };
    const same = (a: string[], b: string[]) => [...a].sort().join() === [...b].sort().join();
    const answer = rows
        .map((row, i) => ({i, on: edits[i] ?? row.on}))
        .filter(({i, on}) => !same(on, rows[i].suggested))
        .map(({i, on}) => `${i}: ${on.join(",")}`)
        .join(" | ") || "approve";

    return (
        <section className="step-panel">
            <header>
                <h1 className="step-panel__title">{title}</h1>
                <p className="step-panel__subtitle">{subtitle}</p>
            </header>
            {isStreaming ? <ProcessingState/> : <>
                <div className="step-panel__body">
                    <ul className="rows">
                        {rows.map((row, i) => (
                            <li key={row.key} className="row row--choices">
                                <div>
                                    <h2>{row.name}</h2>
                                    <small>{row.meta}</small>
                                </div>
                                <div className="toggle-group" role="group" aria-label={row.name}>
                                    {row.choices.map(choice => (
                                        <button key={choice} type="button" className="toggle"
                                                aria-pressed={(edits[i] ?? row.on).includes(choice)}
                                                onClick={() => toggle(row, i, choice)}>
                                            {choice.charAt(0).toUpperCase() + choice.slice(1)}
                                        </button>
                                    ))}
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>
                <footer className="step-panel__footer">
                    <button className="btn btn--solid" onClick={() => onSubmit(answer)}>{submitLabel}</button>
                </footer>
            </>}
        </section>
    );
}

export type PickerOption = { name: string; meta: string; price: string; trust: string; url: string | null; short: string };
export type PickerItem = {
    id: string;      // interrupt id: the backend needs it to match answers to questions
    key: string;     // stays the same when a search is repeated
    name: string;
    when: string;
    reason: string | null;
    options: PickerOption[];
    chosen?: number; // past steps: what was picked
};

export function OptionPicker({title, noun, items, readOnly, isStreaming, placeholder, submitLabel, onSubmit}: {
    title: string;
    noun: string;
    items: PickerItem[];
    readOnly: boolean;
    isStreaming: boolean;
    placeholder: string;
    submitLabel: string;
    onSubmit: (answers: Record<string, string>) => void;
}) {
    const [openKey, setOpenKey] = useState(items[0].key);
    const [picks, setPicks] = useState<Record<string, number>>({});
    const [note, setNote] = useState("");

    const open = items.find(i => i.key === openKey) ?? items[0];
    const pickOf = (item: PickerItem) => picks[item.key] ?? item.chosen ?? 0;

    if (isStreaming) {
        return (
            <section className="step-panel">
                <h1 className="step-panel__title">{title}</h1>
                <ProcessingState/>
            </section>
        );
    }

    const submit = () => {
        if (note.trim()) {
            onSubmit({[open.id]: note.trim()}); // only this one is searched again
            setNote("");
            setPicks({...picks, [open.key]: 0}); // new results, so start from the best match
        } else {
            onSubmit(Object.fromEntries(items.map(i => [i.id, i.options.length ? String(pickOf(i)) : "skip"])));
        }
    };

    const count = `${items.length} ${noun}${items.length === 1 ? "" : "s"}.`;
    const empty = items.filter(i => !i.options.length).length;

    return (
        <section className="step-panel">
            <header>
                <h1 className="step-panel__title">{title}</h1>
                <p className="step-panel__subtitle">
                    {count} {readOnly ? "This is what you chose."
                        : empty ? `We found nothing for ${empty}. Search again, or go on and leave it open.`
                            : "We've picked the best match for each, so just change the ones you don't like."}
                </p>
            </header>

            <div className="step-panel__body">
                <div className="split">
                    <ul className="option-list option-list--tight">
                        {items.map(item => (
                            <li key={item.key}>
                                <button type="button" className="option option--stacked" aria-pressed={item.key === open.key}
                                        onClick={() => {
                                            setOpenKey(item.key);
                                            setNote("");
                                        }}>
                                    <strong>{item.name}</strong>
                                    <small>{item.options[pickOf(item)]?.short ?? "Nothing found"}</small>
                                </button>
                            </li>
                        ))}
                    </ul>

                    <article className="detail">
                        <div>
                            <h2>{open.name}</h2>
                            <p>{open.when}</p>
                        </div>
                        {open.reason && <p>{open.reason}</p>}
                        {open.options.length ? (
                            <fieldset className="choices" aria-label={`Options for ${open.name}`} disabled={readOnly}>
                                {open.options.map((o, i) => (
                                    <div key={`${o.name}-${i}`} className="choice">
                                        <label>
                                            <input type="radio" name={open.key} checked={pickOf(open) === i}
                                                   onChange={() => setPicks({...picks, [open.key]: i})}/>
                                            <span className="choice__text">
                                                <strong>{o.name}</strong>
                                                <small>{o.meta}</small>
                                            </span>
                                        </label>
                                        <span className="choice__price">
                                            <strong>{o.price}</strong>
                                            <small>{o.trust}</small>
                                            {o.url && <small><a href={o.url} target="_blank" rel="noreferrer">See it on their site</a></small>}
                                        </span>
                                    </div>
                                ))}
                            </fieldset>
                        ) : (
                            <div className="no-options">
                                <strong>We couldn't find anything for this one</strong>
                                <p>Tell us what to try below, or leave it open and sort it out later.</p>
                            </div>
                        )}
                    </article>
                </div>
            </div>

            {readOnly
                ? <p>To change these, go back to the step before this one and press the button there.</p>
                : <form className="change-bar" style={{flex: "none"}} onSubmit={(e) => {
                    e.preventDefault();
                    submit();
                }}>
                    <label className="change-bar__field">
                        <span>Not right for {open.name}?</span>
                        <input className="field" value={note} placeholder={placeholder}
                               onChange={(e) => setNote(e.target.value)}/>
                    </label>
                    <button className="btn btn--solid">{note.trim() ? "Search again" : submitLabel}</button>
                </form>}
        </section>
    );
}