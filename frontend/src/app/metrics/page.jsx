"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import Card from "../../components/Card";
import ChartCard from "../../components/ChartCard";
import Loader from "../../components/Loader";
import { useAuth } from "../../hooks/useAuth";
import { apiFetch } from "../../lib/api";

export default function MetricsPage() {
  const { user, loading: authLoading } = useAuth(true);
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!user) return;
    apiFetch("/metrics")
      .then((data) => setMetrics(data))
      .catch((e) => setErr(e.message || "Failed to load metrics"))
      .finally(() => setLoading(false));
  }, [user]);

  if (authLoading || !user) {
    return <Loader loading={true} />;
  }

  if (loading || err || !metrics) {
    return <Loader loading={loading} error={err} empty={!loading && !metrics} emptyText="No metrics available." />;
  }

  const barData = [
    { name: "Accuracy", score: Number((metrics.accuracy * 100).toFixed(2)) },
    { name: "Precision", score: Number((metrics.precision * 100).toFixed(2)) },
    { name: "Recall", score: Number((metrics.recall * 100).toFixed(2)) },
    { name: "F1", score: Number((metrics.f1 * 100).toFixed(2)) },
    { name: "ROC AUC", score: Number((metrics.roc_auc * 100).toFixed(2)) },
  ];

  const rocData = (metrics.roc_curve || []).map((p) => ({
    fpr: p.fpr,
    tpr: p.tpr,
    baseline: p.fpr,
  }));

  const tooltipStyle = {
    backgroundColor: "#000000",
    border: "1px solid #ff0000",
    color: "#ffffff",
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <Card
        title={`Model Evaluation — ${metrics.model_version}`}
        subtitle={`Dataset: ${metrics.dataset} | Test Size: ${metrics.test_size} | Evaluated: ${new Date(metrics.timestamp).toLocaleString()}`}
      />

      <div className="grid-2">
        <ChartCard title="Core Metrics (%)" note="Held-out UCI HAPT test set scores">
          <div style={{ width: "100%", height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={barData}>
                <CartesianGrid stroke="#ff0000" strokeDasharray="3 3" />
                <XAxis dataKey="name" stroke="#ffffff" tick={{ fill: "#ffffff", fontSize: 12 }} />
                <YAxis domain={[0, 100]} stroke="#ffffff" tick={{ fill: "#ffffff", fontSize: 12 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="score" fill="#ff0000" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title={`Macro ROC Curve (AUC: ${metrics.roc_auc})`} note="35-point One-vs-Rest macro average">
          <div style={{ width: "100%", height: 280 }}>
            <ResponsiveContainer>
              <LineChart data={rocData}>
                <CartesianGrid stroke="#ff0000" strokeDasharray="3 3" />
                <XAxis dataKey="fpr" stroke="#ffffff" tick={{ fill: "#ffffff", fontSize: 12 }} />
                <YAxis domain={[0, 1]} stroke="#ffffff" tick={{ fill: "#ffffff", fontSize: 12 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line type="monotone" dataKey="tpr" stroke="#ff0000" strokeWidth={2} dot={false} />
                <Line type="linear" dataKey="baseline" stroke="#ffffff" strokeDasharray="4 4" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <ChartCard title="12x12 Confusion Matrix" note="Diagonal cells highlighted in red">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>True \ Pred</th>
                {(metrics.class_names || []).map((name) => (
                  <th key={name} style={{ fontSize: "0.7rem" }}>{name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(metrics.confusion_matrix || []).map((row, rIdx) => (
                <tr key={metrics.class_names[rIdx] || rIdx}>
                  <td><strong>{metrics.class_names[rIdx]}</strong></td>
                  {row.map((val, cIdx) => (
                    <td
                      key={`${rIdx}-${cIdx}`}
                      style={{
                        backgroundColor: rIdx === cIdx ? "#ff0000" : "#000000",
                        color: "#ffffff",
                        fontWeight: rIdx === cIdx ? 700 : 400,
                        border: "1px solid #ff0000",
                        textAlign: "center",
                      }}
                    >
                      {val}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
}
