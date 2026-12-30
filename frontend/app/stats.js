export function Bars({ title, data, color }) {
  const top = Math.max(1, ...data.map((d) => d[1]));
  return (
    <section>
      <h2>{title}</h2>
      {data.map(([name, n]) => (
        <div className="row" key={name}>
          <span title={name}>{name}</span>
          <em><i style={{ width: `${(n / top) * 100}%`, background: color?.(name) }} /></em>
          <b>{n}</b>
        </div>
      ))}
      {!data.length && <p className="muted">No data for this run.</p>}
    </section>
  );
}

const tally = (items) => Object.entries(items.reduce((a, k) => ({ ...a, [k]: (a[k] || 0) + 1 }), {}))
  .sort((a, b) => b[1] - a[1]);

export default function Stats({ result, unique, color }) {
  const { entities: ents, relations, text, doc } = result;
  const avg = ents.length ? Math.round((ents.reduce((s, e) => s + e.score, 0) / ents.length) * 100) : 0;
  const cards = [
    ["Total mentions", ents.length], ["Unique entities", unique.length],
    ["Types found", new Set(ents.map((e) => e.label)).size], ["Relations", relations.length],
    ["Average confidence", avg + "%"], ["Words", text.split(/\s+/).filter(Boolean).length],
    ["Pages", doc?.pages.length || "–"], ["Pages using OCR", doc?.ocr_pages ?? "–"],
  ];
  const bands = [["90–100%", 0.9, 1.01], ["75–89%", 0.75, 0.9], ["60–74%", 0.6, 0.75], ["below 60%", 0, 0.6]]
    .map(([n, lo, hi]) => [n, ents.filter((e) => e.score >= lo && e.score < hi).length]);
  const perPage = (doc?.pages ?? []).map((p, i) => [`page ${i + 1}`,
    ents.filter((e) => p.words.some((w) => w[4] < e.end && w[5] > e.start)).length]);
  return (
    <div className="scrollview">
      <div className="cards">{cards.map(([k, v]) => <div className="card" key={k}><strong>{v}</strong>{k}</div>)}</div>
      <div className="two">
        <Bars title="Mentions by type" data={tally(ents.map((e) => e.label))} color={color} />
        <Bars title="Most frequent entities" data={unique.slice(0, 8).map((u) => [u.text, u.count])} />
        <Bars title="Confidence spread" data={bands} />
        <Bars title="Relation types" data={tally(relations.map((r) => r.relation))} />
        {perPage.length > 1 && <Bars title="Mentions per page" data={perPage} />}
      </div>
    </div>
  );
}
