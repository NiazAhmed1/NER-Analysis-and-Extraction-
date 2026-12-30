"use client";
import { useEffect, useState } from "react";

export default function Viewer({ name, pages, entities, color, onClose }) {
  const [zoom, setZoom] = useState(70);
  const [mark, setMark] = useState(true);

  useEffect(() => {
    const key = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", key); document.body.style.overflow = ""; };
  }, [onClose]);

  return (
    <div className="viewer" role="dialog" aria-modal="true" aria-label={name}>
      <div className="bar">
        <strong>{name}</strong>
        {entities.length > 0
          ? <label><input type="checkbox" checked={mark} onChange={(e) => setMark(e.target.checked)} /> Highlight entities</label>
          : <span>Extract to see highlights</span>}
        <button onClick={() => setZoom((z) => Math.max(30, z - 10))} aria-label="Zoom out">−</button>
        <span>{zoom}%</span>
        <button onClick={() => setZoom((z) => Math.min(200, z + 10))} aria-label="Zoom in">+</button>
        <button autoFocus onClick={onClose}>Close</button>
      </div>
      <div className="scroll">
        {pages.map((p, n) => (
          <div className="page" key={n} style={{ width: `${zoom}%` }}>
            <img src={p.image} alt={`Page ${n + 1}`} />
            {mark && p.words.map(([x0, y0, x1, y1, start, end], i) => {
              const e = entities.find((x) => start < x.end && end > x.start);
              return e && <span key={i} title={`${e.label}: ${e.text} (${e.score})`}
                style={{ left: `${x0 * 100}%`, top: `${y0 * 100}%`, width: `${(x1 - x0) * 100}%`,
                  height: `${(y1 - y0) * 100}%`, background: color(e.label) }} />;
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
