const Tag = ({ label, color }) => (
  <span className="type" style={{ borderColor: color, background: color + "26" }}>
    <i style={{ background: color }} />{label}
  </span>
);

export function Table({ head, rows, empty }) {
  return (
    <div className="tablebox">
      <table>
        <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
      </table>
      {!rows.length && <p className="muted">{empty}</p>}
    </div>
  );
}
export { Tag };
