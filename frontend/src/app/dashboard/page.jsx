"use client";

import { useEffect, useState } from "react";
import Card from "../../components/Card";
import Loader from "../../components/Loader";
import PhoneFrame from "../../components/PhoneFrame";
import { useAuth } from "../../hooks/useAuth";
import { apiFetch } from "../../lib/api";

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth(true);

  const [samples, setSamples] = useState([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [note, setNote] = useState("");
  const [predResult, setPredResult] = useState(null);
  const [scanning, setScanning] = useState(false);

  const [bridge, setBridge] = useState({ connected: false, url: "" });
  const [bridgeUrl, setBridgeUrl] = useState("");
  const [bridgeMsg, setBridgeMsg] = useState("");

  const [omniStatus, setOmniStatus] = useState(null);
  const [targets, setTargets] = useState([]);
  const [voiceName, setVoiceName] = useState("");
  const [voiceFile, setVoiceFile] = useState(null);
  const [auditResult, setAuditResult] = useState("");

  const [roomFile, setRoomFile] = useState(null);
  const [crowdResult, setCrowdResult] = useState("");
  const [threatResult, setThreatResult] = useState("");

  const [logs, setLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [logsErr, setLogsErr] = useState("");
  const [filterAct, setFilterAct] = useState("");
  const [allUsers, setAllUsers] = useState(false);

  const [manualAct, setManualAct] = useState("");
  const [manualNote, setManualNote] = useState("");
  const [editId, setEditId] = useState("");
  const [editNote, setEditNote] = useState("");
  const [err, setErr] = useState("");

  async function loadLogs(actFilter = filterAct, showAll = allUsers) {
    setLogsLoading(true);
    setLogsErr("");
    try {
      const params = new URLSearchParams({ limit: "20" });
      if (actFilter.trim()) params.set("activity", actFilter.trim());
      if (showAll) params.set("all_users", "true");
      const rows = await apiFetch(`/logs?${params.toString()}`);
      setLogs(rows);
    } catch (e) {
      setLogsErr(e.message || "Failed to load logs");
    } finally {
      setLogsLoading(false);
    }
  }

  async function loadBridge() {
    try {
      const st = await apiFetch("/bridge/status");
      setBridge(st);
      setBridgeUrl(st.url || "");
      if (st.connected) {
        const t = await apiFetch("/bridge/voice/targets").catch(() => ({ targets: [] }));
        setTargets(t.targets || t || []);
      }
    } catch {
      setBridge({ connected: false, url: "" });
    }
  }

  useEffect(() => {
    if (!user) return;
    apiFetch("/samples")
      .then((res) => setSamples(res.samples || []))
      .catch((e) => setErr(e.message));
    loadLogs("", false);
    loadBridge();
  }, [user]);

  async function runHaptPredict() {
    const sample = samples[selectedIdx];
    if (!sample) return null;
    const res = await apiFetch("/predict", {
      method: "POST",
      body: JSON.stringify({
        features: sample.features,
        note: note.trim(),
        source: "local_hapt",
      }),
    });
    setPredResult(res);
    setOmniStatus((prev) => {
      const base = prev || [
        { name: "Posture", value: "Standby" },
        { name: "Speakers", value: "0" },
        { name: "Threat", value: "Clear" },
        { name: "Voicewatch", value: "Locked" },
        { name: "Transit", value: "Local Mode" },
        { name: "Phone State", value: "In Hand" },
      ];
      return base.map((item) =>
        item.name === "Posture"
          ? { name: "Posture", value: `${res.activity} (${(res.confidence * 100).toFixed(0)}%)` }
          : item
      );
    });
    await loadLogs();
    return res;
  }

  function recordFourSeconds() {
    return new Promise((resolve) => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        resolve(null);
        return;
      }
      navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then((stream) => {
          const rec = new MediaRecorder(stream);
          const chunks = [];
          rec.ondataavailable = (e) => chunks.push(e.data);
          rec.onstop = () => {
            stream.getTracks().forEach((t) => t.stop());
            resolve(new Blob(chunks, { type: "audio/webm" }));
          };
          rec.start();
          setTimeout(() => {
            if (rec.state !== "inactive") rec.stop();
          }, 4000);
        })
        .catch(() => resolve(null));
    });
  }

  async function handleToggleScan() {
    if (scanning) {
      setScanning(false);
      return;
    }
    setErr("");
    setScanning(true);
    try {
      const hapt = await runHaptPredict();
      let rows = [
        { name: "Posture", value: hapt ? `${hapt.activity} (${(hapt.confidence * 100).toFixed(0)}%)` : "Ready" },
        { name: "Speakers", value: bridge.connected ? "Scanning..." : "Offline" },
        { name: "Threat", value: bridge.connected ? "Scanning..." : "Offline" },
        { name: "Voicewatch", value: bridge.connected ? "Scanning..." : "Offline" },
        { name: "Transit", value: "Local Mode" },
        { name: "Phone State", value: "In Hand" },
      ];
      setOmniStatus(rows);

      if (bridge.connected) {
        const clip = await recordFourSeconds();
        const fd = new FormData();
        if (clip) fd.append("audio", clip, "clip.webm");
        fd.append("telemetry_json", JSON.stringify({ sample_index: selectedIdx }));
        const gpu = await apiFetch("/bridge/omni", { method: "POST", body: fd }).catch(() => null);
        if (gpu) {
          rows = [
            { name: "Posture", value: hapt ? `${hapt.activity} (${(hapt.confidence * 100).toFixed(0)}%)` : "OK" },
            { name: "Speakers", value: String(gpu.speaker_count ?? gpu.exact_count ?? "0") },
            { name: "Threat", value: String(gpu.threat_event ?? gpu.top_event ?? "Clear") },
            { name: "Voicewatch", value: String(gpu.voice_match ?? "Checked") },
            { name: "Transit", value: String(gpu.transit ?? "Walking") },
            { name: "Phone State", value: String(gpu.phone_state ?? "In Hand") },
          ];
          setOmniStatus(rows);
          await loadLogs();
        }
      }
    } catch (e) {
      setErr(e.message || "Scan failed");
    } finally {
      setScanning(false);
    }
  }

  async function handleEnrollVoice(e) {
    e.preventDefault();
    if (!voiceName.trim() || !voiceFile) return;
    setErr("");
    try {
      const fd = new FormData();
      fd.append("name", voiceName.trim());
      fd.append("file", voiceFile);
      await apiFetch("/bridge/voice/enroll", { method: "POST", body: fd });
      setVoiceName("");
      setVoiceFile(null);
      await loadBridge();
    } catch (e2) {
      setErr(e2.message);
    }
  }

  async function handleDeleteTarget(name) {
    try {
      await apiFetch(`/bridge/voice/targets/${encodeURIComponent(name)}`, { method: "DELETE" });
      await loadBridge();
    } catch (e) {
      setErr(e.message);
    }
  }

  async function handleAuditVoice() {
    if (!voiceFile) return;
    try {
      const fd = new FormData();
      fd.append("file", voiceFile);
      const res = await apiFetch("/bridge/voice/audit", { method: "POST", body: fd });
      const matched = res.matched_targets?.length ? res.matched_targets.join(", ") : (res.matched_name || "UNKNOWN_VOICE");
      setAuditResult(`Matched: ${matched}`);
      await loadLogs();
    } catch (e) {
      setErr(e.message);
    }
  }

  async function handleRoomAction(endpoint) {
    if (!roomFile) return;
    try {
      const fd = new FormData();
      fd.append("file", roomFile);
      const res = await apiFetch(endpoint, { method: "POST", body: fd });
      if (endpoint.includes("crowd")) {
        setCrowdResult(`Speakers: ${res.exact_count ?? res.speaker_count ?? res.count ?? 0}`);
      } else {
        const ev = res.events?.[0]?.label || res.top_event || "Scanned";
        setThreatResult(`Top Event: ${ev}`);
      }
      await loadLogs();
    } catch (e) {
      setErr(e.message);
    }
  }

  async function handleCreateLog(e) {
    e.preventDefault();
    if (!manualAct.trim()) return;
    try {
      await apiFetch("/logs", {
        method: "POST",
        body: JSON.stringify({ activity: manualAct.trim(), note: manualNote.trim() }),
      });
      setManualAct("");
      setManualNote("");
      await loadLogs();
    } catch (e2) {
      setErr(e2.message);
    }
  }

  async function handleSaveEdit(id) {
    try {
      await apiFetch(`/logs/${id}`, {
        method: "PUT",
        body: JSON.stringify({ note: editNote }),
      });
      setEditId("");
      await loadLogs();
    } catch (e) {
      setErr(e.message);
    }
  }

  async function handleDeleteLog(id) {
    try {
      await apiFetch(`/logs/${id}`, { method: "DELETE" });
      await loadLogs();
    } catch (e) {
      setErr(e.message);
    }
  }

  async function handleSaveBridgeUrl(urlVal) {
    setBridgeMsg("");
    try {
      const res = await apiFetch("/bridge/url", {
        method: "PUT",
        body: JSON.stringify({ url: urlVal }),
      });
      setBridgeMsg(res.url ? `Saved: ${res.url}` : "Disconnected bridge");
      await loadBridge();
    } catch (e) {
      setBridgeMsg(e.message);
    }
  }

  async function handleReloadModel() {
    setBridgeMsg("");
    try {
      const res = await apiFetch("/admin/reload-model", { method: "POST" });
      setBridgeMsg(`Reloaded model: ${res.version}`);
    } catch (e) {
      setBridgeMsg(e.message);
    }
  }

  if (authLoading || !user) {
    return <Loader loading={true} />;
  }

  const lastScanText = predResult
    ? `${predResult.activity} (${(predResult.confidence * 100).toFixed(1)}%)`
    : "No scans yet";

  const statusBadge = scanning ? "Active" : predResult ? "Logged" : "Awaiting";

  const activityTabUI = (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
      <label style={{ fontSize: "0.8rem" }}>HAPT Sensor Sample</label>
      <select
        className="input-box"
        value={selectedIdx}
        onChange={(e) => setSelectedIdx(Number(e.target.value))}
      >
        {samples.map((s, idx) => (
          <option key={s.label_id} value={idx}>
            {s.label_id}. {s.activity}
          </option>
        ))}
      </select>
      <input
        className="input-box"
        placeholder="Optional note"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <button type="button" className="phone-action-red" onClick={runHaptPredict}>
        Predict Posture
      </button>
      {predResult && (
        <div className="status-card">
          <div className="phone-readout-row" style={{ borderTop: "none", paddingTop: 0 }}>
            <span>Predicted</span>
            <strong>{predResult.activity} ({(predResult.confidence * 100).toFixed(1)}%)</strong>
          </div>
          {(predResult.top_scores || []).map((t) => (
            <div key={t.label_id} className="phone-readout-row">
              <span>{t.activity}</span>
              <strong style={{ color: "#ff0000" }}>{(t.confidence * 100).toFixed(1)}%</strong>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const voicesTabUI = !bridge.connected ? (
    <div className="state-box">Connect GPU Bridge below to use Voicewatch.</div>
  ) : (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
      <form onSubmit={handleEnrollVoice} style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        <input
          className="input-box"
          placeholder="Speaker name"
          value={voiceName}
          onChange={(e) => setVoiceName(e.target.value)}
        />
        <input type="file" accept="audio/*" onChange={(e) => setVoiceFile(e.target.files?.[0] || null)} />
        <div style={{ display: "flex", gap: "8px" }}>
          <button type="submit" className="btn btn-red" style={{ flex: 1 }}>Enroll</button>
          <button type="button" className="btn" style={{ flex: 1 }} onClick={handleAuditVoice}>Audit</button>
        </div>
      </form>
      {auditResult && <div className="phone-readout-row"><span>Audit</span><strong>{auditResult}</strong></div>}
      {targets.map((t) => {
        const name = typeof t === "string" ? t : t.name;
        return (
          <div key={name} className="phone-readout-row">
            <span>{name}</span>
            <button type="button" className="btn" style={{ padding: "4px 10px" }} onClick={() => handleDeleteTarget(name)}>
              Delete
            </button>
          </div>
        );
      })}
    </div>
  );

  const roomTabUI = !bridge.connected ? (
    <div className="state-box">Connect GPU Bridge below to scan Room audio.</div>
  ) : (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
      <input type="file" accept="audio/*" onChange={(e) => setRoomFile(e.target.files?.[0] || null)} />
      <button type="button" className="phone-action-red" onClick={() => handleRoomAction("/bridge/crowd/count")}>
        Count Speakers
      </button>
      <button type="button" className="phone-action-black" onClick={() => handleRoomAction("/bridge/threat/scan")}>
        Scan Threat
      </button>
      {crowdResult && <div className="phone-readout-row"><span>Crowd</span><strong>{crowdResult}</strong></div>}
      {threatResult && <div className="phone-readout-row"><span>Threat</span><strong>{threatResult}</strong></div>}
    </div>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
      {err && <div className="alert-err">{err}</div>}

      <PhoneFrame
        userEmail={user.email}
        userRole={user.role}
        bridgeConnected={bridge.connected}
        lastScan={lastScanText}
        statusBadge={statusBadge}
        statusData={omniStatus}
        onToggleScan={handleToggleScan}
        onQuickCheck={runHaptPredict}
        scanning={scanning}
        activityContent={activityTabUI}
        voicesContent={voicesTabUI}
        roomContent={roomTabUI}
      />

      <Card title="Prediction History" subtitle="Full CRUD logs stored in MongoDB">
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "14px" }}>
          <input
            className="input-box"
            style={{ maxWidth: "220px" }}
            placeholder="Filter by activity..."
            value={filterAct}
            onChange={(e) => setFilterAct(e.target.value)}
          />
          <button type="button" className="btn" onClick={() => loadLogs(filterAct, allUsers)}>
            Refresh
          </button>
          {user.role === "admin" && (
            <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.88rem" }}>
              <input
                type="checkbox"
                checked={allUsers}
                onChange={(e) => {
                  setAllUsers(e.target.checked);
                  loadLogs(filterAct, e.target.checked);
                }}
              />
              All Users
            </label>
          )}
        </div>

        <form onSubmit={handleCreateLog} style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "16px" }}>
          <input
            className="input-box"
            style={{ maxWidth: "180px" }}
            placeholder="Manual activity"
            value={manualAct}
            onChange={(e) => setManualAct(e.target.value)}
          />
          <input
            className="input-box"
            style={{ maxWidth: "240px" }}
            placeholder="Note"
            value={manualNote}
            onChange={(e) => setManualNote(e.target.value)}
          />
          <button type="submit" className="btn btn-red">Add Log</button>
        </form>

        <Loader loading={logsLoading} error={logsErr} empty={!logsLoading && logs.length === 0} emptyText="No prediction logs yet." />

        {!logsLoading && logs.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Activity</th>
                  <th>Confidence</th>
                  <th>Source</th>
                  <th>Note</th>
                  <th>Time</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((row) => (
                  <tr key={row.id}>
                    <td><strong>{row.activity}</strong></td>
                    <td>{(row.confidence * 100).toFixed(1)}%</td>
                    <td>{row.source}</td>
                    <td>
                      {editId === row.id ? (
                        <input
                          className="input-box"
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                        />
                      ) : (
                        row.note || "-"
                      )}
                    </td>
                    <td>{new Date(row.created_at).toLocaleString()}</td>
                    <td style={{ display: "flex", gap: "6px" }}>
                      {editId === row.id ? (
                        <button type="button" className="btn btn-red" onClick={() => handleSaveEdit(row.id)}>
                          Save
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn"
                          onClick={() => {
                            setEditId(row.id);
                            setEditNote(row.note || "");
                          }}
                        >
                          Edit Note
                        </button>
                      )}
                      <button type="button" className="btn" onClick={() => handleDeleteLog(row.id)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {user.role === "admin" && (
        <Card title="Admin GPU Bridge Panel" subtitle="Manage Cloudflare GPU Tunnel and local HAPT model">
          {bridgeMsg && <div className="alert-err">{bridgeMsg}</div>}
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
            <input
              className="input-box"
              style={{ maxWidth: "360px" }}
              placeholder="https://xxxx.trycloudflare.com"
              value={bridgeUrl}
              onChange={(e) => setBridgeUrl(e.target.value)}
            />
            <button type="button" className="btn btn-red" onClick={() => handleSaveBridgeUrl(bridgeUrl)}>
              Save URL
            </button>
            <button type="button" className="btn" onClick={() => handleSaveBridgeUrl("")}>
              Disconnect
            </button>
            <button type="button" className="btn" onClick={loadBridge}>
              Check Status
            </button>
            <button type="button" className="btn" onClick={handleReloadModel}>
              Reload Local Model
            </button>
          </div>
        </Card>
      )}
    </div>
  );
}
