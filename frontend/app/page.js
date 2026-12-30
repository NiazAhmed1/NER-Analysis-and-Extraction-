"use client";
import { useState } from "react";
import Chips from "./chips";
import Preview from "./preview";
import Stats from "./stats";
import { Table, Tag } from "./tables";
import "./extra.css";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
// green, yellow, red, teal, white, lime, gray, sage, khaki, rose-red
const COLORS = ["#4caf7a", "#e0c04c", "#d9605a", "#3fb8b0", "#e4e4dc", "#a4cf45", "#8f9a94", "#2f8f6b", "#b8ad72", "#a84848"];
const ENTITY_IDEAS = ["person", "designation", "organization", "location", "date", "email", "phone number", "money", "product", "ip address", "malware", "url"];
const RELATION_IDEAS = ["works for", "has designation", "located in", "founded by", "owns", "connects to"];

async function call(path, options) {
  const res = await fetch(API + path, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : `Request failed (${res.status}).`);
  return data;
}

function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const cell = (v) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replaceAll('"', '""')}"`;
};

function group(ents) {
  const map = new Map();
  for (const e of ents) {
    const key = e.label + "|" + e.text.replace(/\s+/g, " ").toLowerCase();
    const u = map.get(key) ?? { text: e.text, label: e.label, count: 0, score: 0 };
    u.count += 1;
    u.score = Math.max(u.score, e.score);
    map.set(key, u);
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.text.localeCompare(b.text));
}

export default function Home() {
  const [tab, setTab] = useState("Workspace");
  const [doc, setDoc] = useState(null);
  const [open, setOpen] = useState(true);
  const [pasted, setPasted] = useState("");
  const [labels, setLabels] = useState(["person", "designation", "organization", "location", "date"]);
  const [rels, setRels] = useState(["works for", "has designation"]);
  const [threshold, setThreshold] = useState(0.4);
  const [result, setResult] = useState(null);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [relSearch, setRelSearch] = useState("");
  const [relType, setRelType] = useState("");
  const [busy, setBusy] = useState("");
  const [fileName, setFileName] = useState("");
  const [note, setNote] = useState("");

  const text = doc ? doc.text : pasted;
  const unique = group(result?.entities ?? []);
  const color = (l) => COLORS[Math.max(0, result?.labels.indexOf(l) ?? 0) % COLORS.length];
  const shown = unique.filter((u) => (!type || u.label === type) && u.text.toLowerCase().includes(search.toLowerCase()));
  const links = (result?.relations ?? []).filter((r) => (!relType || r.relation === relType)
    && `${r.head} ${r.tail}`.toLowerCase().includes(relSearch.toLowerCase()));
  const resetFilters = () => { setSearch(""); setType(""); setRelSearch(""); setRelType(""); };

  async function run(state, job) {
    setBusy(state); setNote("");
    try { await job(); } catch (e) { setNote(e.message); }
    setBusy("");
  }

  const upload = (f) => f && run("reading", async () => {
    setFileName(f.name);
    const body = new FormData();
    body.append("file", f);
    const d = await call("/extract", { method: "POST", body });
    setResult(null);
    setDoc({ ...d, name: f.name });
    setOpen(true);
    if (!d.text) setNote("No text found in this file.");
  });

  const analyze = () => run("extracting", async () => {
    const d = await call("/analyze", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, labels, relations: rels, threshold }),
    });
    setResult({ ...d, text, labels, doc });
    resetFilters(); setTab("Entities");
  });

  const clearAll = () => {
    setDoc(null); setPasted(""); setResult(null); setNote(""); resetFilters(); setTab("Workspace");
  };

  const json = () => download("results.json", JSON.stringify({ entities: unique, relations: result.relations }, null, 2), "application/json");
  const csv = () => download("results.csv", "\uFEFF" + [
    ["kind", "text_or_head", "label_or_relation", "tail", "count", "score"],
    ...unique.map((u) => ["entity", u.text, u.label, "", u.count, u.score]),
    ...result.relations.map((r) => ["relation", r.head, r.relation, r.tail, "", r.score]),
  ].map((r) => r.map(cell).join(",")).join("\n"), "text/csv");

  const filterChips = (values, value, set) => (
    <div className="chips">{["", ...new Set(values)].map((l) =>
      <button key={l} className={"chip" + (value === l ? " on" : "")} onClick={() => set(l)}>{l || "all types"}</button>)}</div>
  );

  return (
    <div className="app">
      <header>
        <h1>EntityLens</h1>
        <nav>{["Workspace", "Stats", "Entities", "Relations"].map((t) =>
          <button key={t} className={tab === t ? "on" : ""} disabled={t !== "Workspace" && !result} onClick={() => setTab(t)}>
            {t}{result && t === "Entities" && <b>{unique.length}</b>}{result && t === "Relations" && <b>{result.relations.length}</b>}
          </button>)}</nav>
        <div>
          {result && <><button onClick={json}>JSON</button> <button onClick={csv}>CSV</button> </>}
          {(doc || pasted) && <button onClick={clearAll} disabled={!!busy}>Clear all</button>}
        </div>
      </header>

      <main>
        <div className="workspace" hidden={tab !== "Workspace"}>
          <section className="left" aria-busy={!!busy}>
            {busy && <div className="busy" role="status">
              <i className="spin" />
              <strong>{busy === "reading" ? "Reading for you…" : "Finding entities…"}</strong>
              <span>{busy === "reading" ? fileName : doc?.name ?? "Your pasted text"}</span>
              <span className="muted">Large or scanned files can take a while.</span>
            </div>}
            {doc ? <>
              <div hidden={!open} style={{ display: "contents" }}>
                <Preview doc={doc} color={color} entities={result?.doc === doc ? result.entities : []} onClose={() => setOpen(false)} />
              </div>
              {!open && <div className="drop">
                <b>{doc.name}</b>
                <span>The view is closed. Your file and results are kept.</span>
                <button onClick={() => setOpen(true)}>Open view</button>
              </div>}
            </> : <>
              <label className="drop" onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); if (!busy) upload(e.dataTransfer.files[0]); }}>
                <b>Drop a file or click to choose</b>
                <span>PDF, image or TXT, up to 20 MB</span>
                <input type="file" accept=".pdf,.txt,image/*" disabled={!!busy}
                  onChange={(e) => { upload(e.target.files[0]); e.target.value = ""; }} />
              </label>
              <textarea value={pasted} maxLength={200000} disabled={!!busy} aria-label="Paste text" placeholder="Or paste your text here"
                onChange={(e) => { setPasted(e.target.value); setResult(null); }} />
              <small className="muted">{pasted.length.toLocaleString()} of 200,000 characters</small>
            </>}
          </section>
          <section className="settings">
            <h2>What to find</h2>
            <Chips title="Entity types" values={labels} onChange={setLabels} suggestions={ENTITY_IDEAS} />
            <Chips title="Relation types" values={rels} onChange={setRels} suggestions={RELATION_IDEAS} />
            <label>Minimum confidence: {Math.round(threshold * 100)}%
              <input type="range" min="0.1" max="0.9" step="0.05" value={threshold} onChange={(e) => setThreshold(+e.target.value)} /></label>
            <button className="primary" onClick={analyze} disabled={!!busy || !text.trim() || !labels.length}>
              {busy === "extracting" ? <><i className="spin" />Extracting</> : "Extract entities"}</button>
            <p className="error" role="status">{note}</p>
          </section>
        </div>

        {result && tab === "Stats" && <Stats result={result} unique={unique} color={color} />}

        {result && tab === "Entities" && <div className="scrollview">
          <input className="search" value={search} placeholder="Search entities" aria-label="Search entities" onChange={(e) => setSearch(e.target.value)} />
          {filterChips(unique.map((u) => u.label), type, setType)}
          <Table head={["Entity", "Type", "Count", "Confidence"]} empty="No matching entities."
            rows={shown.map((u) => [u.text, <Tag label={u.label} color={color(u.label)} />, u.count, Math.round(u.score * 100) + "%"])} />
        </div>}

        {result && tab === "Relations" && <div className="scrollview">
          <input className="search" value={relSearch} placeholder="Search by source or target" aria-label="Search relations" onChange={(e) => setRelSearch(e.target.value)} />
          {filterChips(result.relations.map((r) => r.relation), relType, setRelType)}
          <Table head={["Source", "Relation", "Target", "Confidence"]} empty="No matching relations."
            rows={links.map((r) => [r.head, r.relation, r.tail, Math.round(r.score * 100) + "%"])} />
        </div>}
      </main>
    </div>
  );
}
