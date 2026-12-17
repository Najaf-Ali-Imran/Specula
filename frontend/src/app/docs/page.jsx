import Card from "../../components/Card";

export const revalidate = 60;

async function getLeaderboard() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";
  try {
    const res = await fetch(`${apiUrl}/public/leaderboard`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return { rows: [], offline: true };
    const rows = await res.json();
    return { rows, offline: false };
  } catch {
    return { rows: [], offline: true };
  }
}

export default async function DocsPage() {
  const { rows, offline } = await getLeaderboard();

  const stages = [
    { name: "1. gather.py", desc: "Downloads/extracts UCI HAPT, validates 561-feature rows with Pydantic, and saves to MongoDB raw_hapt." },
    { name: "2. clean.py", desc: "Applies median null-fill, duplicate removal, L2-norm 3.0*IQR outlier filtering, and type normalization." },
    { name: "3. features.py", desc: "Fits VarianceThreshold, StandardScaler, and PCA(80) on training data only to prevent leakage." },
    { name: "4. model.py", desc: "Trains LogisticRegression on CPU, saves hapt_model.joblib + 12 real test samples, and serves load_bundle()." },
    { name: "5. evaluate.py", desc: "Computes Accuracy, Precision, Recall, F1, 12x12 Confusion Matrix, and macro OvR ROC curve into MongoDB." },
  ];

  const renderModes = [
    { route: "/", mode: "SSG", reason: "Static minimal landing card" },
    { route: "/docs", mode: "ISR (60s)", reason: "Pipeline docs + live model accuracy summary revalidated every 60s" },
    { route: "/login, /register", mode: "CSR", reason: "Interactive controlled forms with validation and JWT login" },
    { route: "/dashboard, /metrics", mode: "CSR", reason: "Protected user/admin mobile workspace, CRUD logs, and live charts" },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <Card
        title="Specula Model & Pipeline Documentation"
        subtitle="UCI HAPT Dataset: 10,929 rows | 561 features | 12 classes (6 basic + 6 postural transitions)"
      >
        <p style={{ fontSize: "0.94rem" }}>
          Specula uses a hybrid local-first architecture. The local CPU model runs
          100% offline with zero proprietary weights in the repository. When a
          private Kaggle GPU server is connected via Cloudflare Tunnel, FastAPI
          proxies audio and telemetry requests securely to the GPU models.
        </p>
      </Card>

      <Card
        title="Live Model Summary (ISR — Revalidated Every 60s)"
        subtitle="Fetched from GET /public/leaderboard"
      >
        {offline ? (
          <div className="state-box">
            Backend API is currently offline. Start FastAPI on port 8000 to load live model runs.
          </div>
        ) : rows.length === 0 ? (
          <div className="state-box">
            No evaluation runs stored yet. Run python run_pipeline.py in backend/ first.
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Version</th>
                  <th>Dataset</th>
                  <th>Accuracy</th>
                  <th>Precision</th>
                  <th>Recall</th>
                  <th>F1</th>
                  <th>ROC AUC</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => (
                  <tr key={`${row.model_version}-${row.timestamp}-${idx}`}>
                    <td><strong>{row.model_version}</strong></td>
                    <td>{row.dataset}</td>
                    <td>{(row.accuracy * 100).toFixed(2)}%</td>
                    <td>{(row.precision * 100).toFixed(2)}%</td>
                    <td>{(row.recall * 100).toFixed(2)}%</td>
                    <td>{(row.f1 * 100).toFixed(2)}%</td>
                    <td>{row.roc_auc}</td>
                    <td>{new Date(row.timestamp).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="5-Stage AI Pipeline (backend/pipeline/)">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Stage</th>
                <th>Responsibility</th>
              </tr>
            </thead>
            <tbody>
              {stages.map((s) => (
                <tr key={s.name}>
                  <td><strong>{s.name}</strong></td>
                  <td>{s.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Next.js Rendering Strategy (SSG / ISR / CSR)">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Route</th>
                <th>Mode</th>
                <th>Purpose</th>
              </tr>
            </thead>
            <tbody>
              {renderModes.map((r) => (
                <tr key={r.route}>
                  <td><strong>{r.route}</strong></td>
                  <td><span className="badge">{r.mode}</span></td>
                  <td>{r.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
