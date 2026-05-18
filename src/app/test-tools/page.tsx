"use client";

import { useState } from "react";

export default function TestToolsPage() {
  const [result, setResult] = useState<string>("");
  const [loading, setLoading] = useState(false);

  async function runConcurrencyTest() {
    setLoading(true);
    setResult("");
    try {
      const res = await fetch("/api/test/concurrent", { method: "POST" });
      const data = await res.json();
      setResult(JSON.stringify(data, null, 2));
    } catch (err) {
      setResult(String(err));
    } finally {
      setLoading(false);
    }
  }

  const runResetWebhook = async () => {
    const uniqueId = `evt_${Date.now()}`;
    try {
      const res = await fetch('/api/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId: uniqueId, type: 'quota-reset' }),
      });
      const data = await res.json();
      alert(`Reset webhook status: ${res.status}. Data: ${JSON.stringify(data)}`);
    } catch (err) {
      alert('Failed to execute reset action');
    }
  };

  const runIdempotencyTest = async () => {
    const duplicateId = `evt_test_${Date.now()}`;
    const payload = { eventId: duplicateId, type: 'quota-reset' };

    try {
      const res1 = await fetch('/api/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data1 = await res1.json();

      const res2 = await fetch('/api/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data2 = await res2.json();

      alert(
        `Call 1 Status: ${res1.status} (${JSON.stringify(data1)})\n` +
        `Call 2 Status: ${res2.status} (${JSON.stringify(data2)})`
      );
    } catch (err) {
      alert('Idempotency execution script error');
    }
  };

  return (
    <main style={{ maxWidth: 700, margin: "60px auto", padding: "0 20px" }}>
      <h1 style={{ fontSize: 24, marginBottom: 8 }}>Test Tools</h1>
      <p style={{ color: "#666", marginBottom: 32 }}>
        Use these tools to test concurrency, webhooks, and quota resets.
      </p>

      {/* Concurrency Test Block */}
      <div style={{
        border: "1px solid #e5e7eb",
        borderRadius: 12,
        padding: 24,
        marginBottom: 24,
      }}>
        <h2 style={{ fontSize: 18, marginBottom: 8 }}>Concurrency Test</h2>
        <p style={{ color: "#666", marginBottom: 16, fontSize: 14 }}>
          Fires 10 lead creation requests simultaneously. 
          Verifies that round-robin stays fair and no provider 
          gets duplicate assignments.
        </p>
        <button
          onClick={runConcurrencyTest}
          disabled={loading}
          style={{
            padding: "10px 20px",
            background: loading ? "#94a3b8" : "#1d4ed8",
            color: "white",
            border: "none",
            borderRadius: 8,
            cursor: loading ? "not-allowed" : "pointer",
            fontWeight: 500,
          }}
        >
          {loading ? "Running..." : "Run 10 Simultaneous Requests"}
        </button>
      </div>

      {/* ─── ADDED: Webhook & Idempotency Controls Block ─── */}
      <div style={{
        border: "1px solid #e5e7eb",
        borderRadius: 12,
        padding: 24,
        marginBottom: 24,
      }}>
        <h2 style={{ fontSize: 18, marginBottom: 8 }}>Webhook & Idempotency Testing</h2>
        <p style={{ color: "#666", marginBottom: 16, fontSize: 14 }}>
          Trigger system quota resets and test deduplication mechanisms using transactional webhook logic.
        </p>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          <button
            onClick={runResetWebhook}
            style={{
              padding: "10px 20px",
              background: "#10b981",
              color: "white",
              border: "none",
              borderRadius: 8,
              cursor: "pointer",
              fontWeight: 500,
            }}
          >
            Reset All Quotas
          </button>
          
          <button
            onClick={runIdempotencyTest}
            style={{
              padding: "10px 20px",
              background: "#ef4444",
              color: "white",
              border: "none",
              borderRadius: 8,
              cursor: "pointer",
              fontWeight: 500,
            }}
          >
            Test Idempotency (Call Twice)
          </button>
        </div>
      </div>

      {result && (
        <div style={{
          background: "#f8fafc",
          border: "1px solid #e5e7eb",
          borderRadius: 8,
          padding: 16,
        }}>
          <h3 style={{ fontSize: 15, marginBottom: 8 }}>Result:</h3>
          <pre style={{
            fontSize: 12,
            overflowX: "auto",
            whiteSpace: "pre-wrap",
            color: "#374151",
          }}>
            {result}
          </pre>
        </div>
      )}
    </main>
  );
}