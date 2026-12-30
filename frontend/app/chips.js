"use client";
import { useState } from "react";

const VALID = /^[\p{L}\p{N}_-]+( [\p{L}\p{N}_-]+){0,2}$/u;

export default function Chips({ title, values, onChange, suggestions }) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");

  function add(raw) {
    const v = raw.trim().replace(/\s+/g, " ").toLowerCase();
    if (!v) return;
    if (v.length > 30 || !VALID.test(v)) return setError("Use a short tag: up to 3 words and 30 characters.");
    if (values.length >= 15) return setError("You can add up to 15 types.");
    if (!values.includes(v)) onChange([...values, v]);
    setDraft(""); setError("");
  }

  return (
    <div className="field">
      <h3>{title} <small>{values.length}/15</small></h3>
      <div className="chips">
        {values.map((v) => (
          <button key={v} className="chip on" aria-label={`Remove ${v}`}
            onClick={() => onChange(values.filter((x) => x !== v))}>{v} ×</button>
        ))}
        <input value={draft} maxLength={30} aria-label={`Add to ${title}`} placeholder="Type and press Enter"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(draft); } }} />
      </div>
      <div className="chips">
        {suggestions.filter((s) => !values.includes(s)).map((s) => (
          <button key={s} className="chip" onClick={() => add(s)}>+ {s}</button>
        ))}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
