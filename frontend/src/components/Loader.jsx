export default function Loader({ loading, error, empty, emptyText = "No data yet." }) {
  if (loading) {
    return <div className="state-box">Loading...</div>;
  }
  if (error) {
    return <div className="alert-err">{error}</div>;
  }
  if (empty) {
    return <div className="state-box">{emptyText}</div>;
  }
  return null;
}
