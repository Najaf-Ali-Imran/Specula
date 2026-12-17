export default function ChartCard({ title, note, children }) {
  return (
    <section className="card">
      <h2 className="card-title">{title}</h2>
      {note && <p className="card-sub">{note}</p>}
      {children}
    </section>
  );
}
