import React, { useState } from "react";
import { useVerification, useInstitutions } from "../hooks";
import HCSSequenceViewer from "../components/HCSSequenceViewer";
import AlgorithmBadge from "../components/AlgorithmBadge";
import TamperDetector from "../components/TamperDetector";

const STATUS_COLORS: Record<string, string> = {
  VERIFIED: "badge-green",
  TAMPERED: "badge-red",
  INCOMPLETE: "badge-yellow",
  NOT_FOUND: "badge-muted",
};

export default function Verifier() {
  const { institutions } = useInstitutions();
  const { result, loading, error, verify } = useVerification();
  const [instId, setInstId] = useState("");
  const [seq, setSeq] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (instId && seq) verify(instId, seq);
  };

  return (
    <div className="page-verifier">
      <section className="section">
        <h2 className="section-title">Verify Computation Receipt</h2>
        <p className="text-muted" style={{ marginBottom: "1.5rem" }}>
          Enter the institution and HCS sequence number to independently verify
          any computation receipt anchored on Hedera Consensus Service.
        </p>

        <form onSubmit={handleSubmit} className="verify-form">
          <div className="form-group">
            <label htmlFor="inst">Institution</label>
            <select
              id="inst"
              value={instId}
              onChange={(e) => setInstId(e.target.value)}
              required
            >
              <option value="">Select institution…</option>
              {institutions.map((i) => (
                <option key={i.institutionId} value={i.institutionId}>
                  {i.name} ({i.hcsTopicId})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="seq">HCS Sequence Number</label>
            <input
              id="seq"
              type="text"
              placeholder="e.g. 2"
              value={seq}
              onChange={(e) => setSeq(e.target.value)}
              required
              className="mono"
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? "Verifying…" : "Verify on Hedera"}
          </button>
        </form>

        {error && <div className="error-banner">{error}</div>}
      </section>

      {result && (
        <section className="section verify-result">
          <div className="result-header">
            <h3>Verification Result</h3>
            <span
              className={`badge ${STATUS_COLORS[result.integrityStatus] || "badge-muted"}`}
            >
              {result.integrityStatus}
            </span>
          </div>

          {result.integrityStatus === "TAMPERED" && (
            <TamperDetector result={result} />
          )}

          <div className="result-message">{result.integrityMessage}</div>

          <div className="result-details">
            <DetailRow label="Record ID" value={result.recordId} mono />
            <DetailRow
              label="Computation Type"
              value={result.computationType}
            />
            <DetailRow
              label="Algorithm"
              value={
                <AlgorithmBadge
                  version={result.algorithmVersion}
                  hash={result.algorithmHash}
                />
              }
            />
            <DetailRow label="Result Summary" value={result.resultSummary} />
            <DetailRow label="Institution" value={result.institutionName} />
            <DetailRow
              label="Pre-Commit"
              value={result.preCommitTimestamp}
              mono
            />
            <DetailRow
              label="Post-Anchor"
              value={result.postAnchorTimestamp}
              mono
            />
            <DetailRow label="Verified At" value={result.verifiedAt} mono />
          </div>

          <HCSSequenceViewer
            sequence={result.hcsSequence}
            timestamp={result.hcsConsensusTimestamp}
            explorerUrl={result.hederaExplorerUrl}
          />
        </section>
      )}

      {/* Quick-verify shortcuts */}
      <section className="section">
        <h2 className="section-title">Quick Verify (Demo Records)</h2>
        <p className="text-muted" style={{ marginBottom: "1rem" }}>
          Click a button below to verify a pre-staged demo record.
        </p>
        <div className="quick-verify-grid">
          {institutions.slice(0, 2).map((inst) => (
            <div key={inst.institutionId} className="quick-verify-group">
              <h4>{inst.name}</h4>
              {[2, 4, 6, 8].map((s) => (
                <button
                  key={s}
                  className="btn btn-sm btn-outline"
                  onClick={() => {
                    setInstId(inst.institutionId);
                    setSeq(String(s));
                    verify(inst.institutionId, String(s));
                  }}
                >
                  Seq #{s}
                </button>
              ))}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function DetailRow({
  label,
  value,
  mono,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="detail-row">
      <span className="detail-label">{label}</span>
      <span className={`detail-value${mono ? " mono" : ""}`}>{value}</span>
    </div>
  );
}
