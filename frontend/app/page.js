"use client";
import { useEffect, useState } from "react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const COLORS = ["#ffe066", "#a5d8ff", "#b2f2bb", "#ffc9c9", "#d0bfff", "#ffd8a8", "#99e9f2"];
const split = (s) => s.split(",").map((x) => x.trim()).filter(Boolean);

async function call(path, options) {
  const res = await fetch(API + path, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : `Request failed (${res.status})`);
  return data;
}

function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const cell = (v) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // block spreadsheet formula injection
  return `"${s.replaceAll('"', '""')}"`;
};

export default function Home() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [text, setText] = useState("");
  const [labels, setLabels] = useState("person, organization, location, date, email, phone number, money");
  const [rels, setRels] = useState("works for, located in, founded by");
  const [threshold, setThreshold] = useState(0.4);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!file) return setPreview("");
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function run(label, job) {
    setBusy(label); setNote("");
    try { await job(); } catch (e) { setNote(e.message); }
    setBusy("");
  }

  const upload = (f) => f && run("Reading file…", async () => {
    setFile(f); setText(""); setResult(null);
    const body = new FormData();
    body.append("file", f);
    const d = await call("/extract", { method: "POST", body });
    setText(d.text);
    setNote(d.text ? `Read ${d.pages} page(s), ${d.ocr_pages} with OCR.` : "No text found in this file.");
  });

  const analyze = () => run("Extracting…", async () => {
    const sent = text;
    const d = await call("/analyze", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: sent, labels: split(labels), relations: split(rels), threshold }),
    });
    setResult({ ...d, text: sent, labels: split(labels) });
  });

  const color = (l) => COLORS[result.labels.indexOf(l) % COLORS.length];

  function marked() {
    const out = [];
    let at = 0;
    // API offsets count code points, so slice an array of characters
    const chars = Array.from(result.text);
    result.entities.forEach((e, i) => {
      if (e.start < at) return;
      out.push(chars.slice(at, e.start).join(""),
        <mark key={i} title={`${e.label} ${e.score}`} style={{ background: color(e.label) }}>
          {chars.slice(e.start, e.end).join("")}<small>{e.label}</small></mark>);
      at = e.end;
    });
    return [...out, chars.slice(at).join("")];
  }

  const exportCsv = () => download("results.csv", "\uFEFF" + [
    ["type", "text_or_head", "label_or_relation", "tail", "score"],
    ...result.entities.map((e) => ["entity", e.text, e.label, "", e.score]),
    ...result.relations.map((r) => ["relation", r.head, r.relation, r.tail, r.score]),
  ].map((r) => r.map(cell).join(",")).join("\n"), "text/csv");

  return (
    <main>
      <header><h1>DocNER</h1><p>Find the names, dates and links inside any document.</p></header>
      <div className="grid">
        <section>
          <h2>Document</h2>
          <label className="drop" onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); if (!busy) upload(e.dataTransfer.files[0]); }}>
            {file ? file.name : "Drop a PDF, image or TXT here, or click to choose"}
            <input type="file" accept=".pdf,.txt,image/*" disabled={!!busy}
              onChange={(e) => { upload(e.target.files[0]); e.target.value = ""; }} />
          </label>
          {preview && (file.type.startsWith("image/")
            ? <img src={preview} alt="Uploaded document" />
            : <iframe src={preview} title="Document preview" />)}
        </section>
        <section>
          <h2>Text</h2>
          <textarea value={text} disabled={!!busy} placeholder="Paste text here, or upload a file to fill this in."
            onChange={(e) => setText(e.target.value)} />
          <label>Entity types<input value={labels} onChange={(e) => setLabels(e.target.value)} /></label>
          <label>Relation types (leave empty to skip)<input value={rels} onChange={(e) => setRels(e.target.value)} /></label>
          <label>Minimum confidence: {threshold}
            <input type="range" min="0.1" max="0.9" step="0.05" value={threshold}
              onChange={(e) => setThreshold(+e.target.value)} /></label>
          <button onClick={analyze} disabled={!!busy || !text.trim() || !split(labels).length}>{busy || "Extract"}</button>
          <p role="status">{note}</p>
        </section>
      </div>
      {result && (
        <section className="results">
          <h2>{result.entities.length} entities, {result.relations.length} relations</h2>
          <button onClick={() => download("results.json", JSON.stringify(result, null, 2), "application/json")}>Download JSON</button>
          <button onClick={exportCsv}>Download CSV</button>
          <div className="marked">{marked()}</div>
          <table>
            <thead><tr><th>Text or head</th><th>Label or relation</th><th>Tail</th><th>Score</th></tr></thead>
            <tbody>
              {result.entities.map((e, i) => <tr key={"e" + i}><td>{e.text}</td><td>{e.label}</td><td /><td>{e.score}</td></tr>)}
              {result.relations.map((r, i) => <tr key={"r" + i}><td>{r.head}</td><td>{r.relation}</td><td>{r.tail}</td><td>{r.score}</td></tr>)}
            </tbody>
          </table>
        </section>
      )}
    </main>
  );
}
