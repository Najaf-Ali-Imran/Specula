"use client";

import { useState } from "react";
import { Activity, Home, Mic, Radio, User, Users } from "lucide-react";
import SpeculaLogo from "./SpeculaLogo";

export default function PhoneFrame({
  userEmail = "",
  userRole = "user",
  bridgeConnected = false,
  lastScan = "No scans yet",
  statusBadge = "Awaiting",
  statusData = null,
  onToggleScan = null,
  onQuickCheck = null,
  scanning = false,
  voicesContent = null,
  roomContent = null,
  activityContent = null,
}) {
  const [tab, setTab] = useState("home");

  const rows = statusData || [
    { name: "Posture", value: "Standby" },
    { name: "Speakers", value: "0" },
    { name: "Threat", value: "Clear" },
    { name: "Voicewatch", value: "Locked" },
    { name: "Transit", value: "Unknown" },
    { name: "Phone State", value: "Still" },
  ];

  const tabs = [
    { id: "home", label: "Home", Icon: Home },
    { id: "voices", label: "Voices", Icon: Mic },
    { id: "room", label: "Room", Icon: Users },
    { id: "activity", label: "Activity", Icon: Activity },
  ];

  return (
    <div className="phone-wrap">
      <div className="phone-shell">
        <div className="phone-punch" />

        <div className="phone-header">
          <div className="phone-brand">
            <SpeculaLogo size={24} arcColor="#ff0000" />
            <span>Specula</span>
          </div>
          <div
            className="phone-user-btn"
            title={userEmail ? `${userEmail} (${userRole})` : userRole}
          >
            <User size={15} />
          </div>
        </div>

        <p className="phone-tagline">Always watching. Always listening.</p>

        <div className="phone-pill">
          <Radio size={13} color="#ff0000" />
          <span>{bridgeConnected ? "AI/ML Connected" : "Local HAPT Connected"}</span>
        </div>

        <div className="phone-screen">
          {tab === "home" && (
            <>
              <div className="status-card">
                <div className="status-card-top">
                  <Activity size={16} color="#ff0000" />
                  <span>System Status</span>
                </div>
                <div className="status-card-body">
                  <div>
                    <div className="status-caption">Last Inspected</div>
                    <div className="status-value">{lastScan}</div>
                  </div>
                  <span className="badge">{statusBadge}</span>
                </div>
              </div>

              <div className="phone-section-lbl">Choose Analysis Mode</div>

              <button type="button" className="phone-action-red" onClick={onToggleScan}>
                <Radio size={17} />
                <span>{scanning ? "Stop Scanning" : "Start Full Scan"}</span>
              </button>

              <button type="button" className="phone-action-black" onClick={onQuickCheck}>
                <Activity size={17} color="#ff0000" />
                <span>Quick Posture Check</span>
              </button>

              <div className="phone-readouts">
                {rows.map((row) => (
                  <div key={row.name} className="phone-readout-row">
                    <span>{row.name}</span>
                    <strong>{row.value}</strong>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === "voices" && (
            voicesContent || <div className="state-box">Voicewatch panel ready.</div>
          )}

          {tab === "room" && (
            roomContent || <div className="state-box">Room acoustic monitor ready.</div>
          )}

          {tab === "activity" && (
            activityContent || <div className="state-box">HAPT posture monitor ready.</div>
          )}
        </div>

        <div className="phone-tabs">
          {tabs.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className={`phone-tab ${tab === id ? "active" : ""}`}
              onClick={() => setTab(id)}
            >
              <Icon size={18} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
