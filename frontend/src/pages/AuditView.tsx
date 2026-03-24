import React, { useState } from "react";
import { useAudit, useInstitutions } from "../hooks";
import ComplianceTimeline from "../components/ComplianceTimeline";

export default function AuditView() {
  const { institutions, loading: instLoading } = useInstitutions();
  const { report, loading, error, generate } = useAudit(
    institutions.length > 0 ? institutions[0].institutionId : null,
  );
  const [instId, setInstId] = useState(institutions[0]?.institutionId ?? "");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    generate(startDate || undefined, endDate || undefined);
  };

  return (
    <div className="page-audit">
      <section className="section">
        <h2 className="section-title">Compliance & Audit Reports</h2>
        <p className="text-muted" style={{ marginBottom: "1.5rem" }}>
          Generate audit-ready compliance reports for regulatory submission. All
          computation records are independently verifiable on Hedera's immutable
          ledger.
        </p>

        <form onSubmit={handleGenerate} className="audit-form">
          <div className="form-group">
            <label htmlFor="inst-audit">Institution</label>
            <select
              id="inst-audit"
              value={instId}
              onChange={(e) => setInstId(e.target.value)}
              required
            >
              {institutions.map((i) => (
                <option key={i.institutionId} value={i.institutionId}>
                  {i.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="start">Start Date (opt)</label>
              <input
                id="start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label htmlFor="end">End Date (opt)</label>
              <input
                id="end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading || instLoading}
          >
            {loading ? "Generating…" : "Generate Report"}
          </button>
        </form>

        {error && <div className="error-banner">{error}</div>}
      </section>

      {report && (
        <section className="section audit-report">
          <div className="report-header">
            <h3>Audit Report</h3>
            <span className="report-period">
              {new Date(report.periodStart).toLocaleDateString()} —{" "}
              {new Date(report.periodEnd).toLocaleDateString()}
            </span>
          </div>

          <p className="text-muted">{report.institutionName}</p>

          {/* Executive Summary */}
          <div className="audit-summary">
            <div className="summary-stat">
              <span className="summary-value">{report.totalComputations}</span>
              <span className="summary-label">Total Computations</span>
            </div>
            <div className="summary-stat">
              <span className="summary-value">
                {report.verifiedComputations}
              </span>
              <span className="summary-label">Verified</span>
            </div>
            <div className="summary-stat">
              <span className="summary-value">{report.tamperAttempts}</span>
              <span className="summary-label">Tamper Attempts</span>
            </div>
            <div className="summary-stat">
              <span className="summary-value">
                {report.algorithmVersionChanges}
              </span>
              <span className="summary-label">Algo Changes</span>
            </div>
            <div className="summary-stat">
              <span className="summary-value">
                {report.integrityScore.toFixed(0)}%
              </span>
              <span className="summary-label">Integrity Score</span>
            </div>
            <div className="summary-stat">
              <span className="summary-value">
                {report.averagePreCommitLeadTime.toFixed(1)}s
              </span>
              <span className="summary-label">Avg Pre-Commit Lead</span>
            </div>
          </div>

          {/* Timeline */}
          <h4 className="subsection-title">Verification Timeline</h4>
          <ComplianceTimeline records={report.records} />

          {/* Auditor note */}
          <div className="audit-note">
            <h4>Auditor Note</h4>
            <p>{report.auditorNote}</p>
          </div>

          <p className="text-xs text-muted" style={{ marginTop: "2rem" }}>
            Report generated: {new Date(report.generatedAt).toLocaleString()}
          </p>
        </section>
      )}
    </div>
  );
}
