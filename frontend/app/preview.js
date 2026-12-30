"use client";
import { useState } from "react";

export default function Preview({ doc, entities, color, onClose }) {
  const [zoom, setZoom] = useState(100);
  const [mark, setMark] = useState(true);
  return (
    <div className="preview">
      <div className="bar">
        <strong title={doc.name}>{doc.name}</strong>
        {entities.length > 0 && <label><input type="checkbox" checked={mark} onChange={(e) => setMark(e.target.checked)} /> Highlight</label>}
        {doc.pages.length > 0 && <>
          <button onClick={() => setZoom((z) => Math.max(50, z - 25))} aria-label="Zoom out">−</button>
          <span>{zoom}%</span>
          <button onClick={() => setZoom((z) => Math.min(250, z + 25))} aria-label="Zoom in">+</button></>}
        <button onClick={onClose}>Close view</button>
      </div>
      <div className="pages">
        {!doc.pages.length && <pre>{doc.text}</pre>}
        {doc.pages.map((p, n) => (
          <div className="page" key={n} style={{ width: `${zoom}%` }}>
            <img src={p.image} alt={`Page ${n + 1}`} />
            {mark && p.words.map(([x0, y0, x1, y1, start, end], i) => {
              const e = entities.find((x) => start < x.end && end > x.start);
              return e && <span key={i} title={`${e.label}: ${e.text}`}
                style={{ left: `${x0 * 100}%`, top: `${y0 * 100}%`, width: `${(x1 - x0) * 100}%`,
                  height: `${(y1 - y0) * 100}%`, background: color(e.label) }} />;
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
