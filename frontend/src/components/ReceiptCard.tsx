import React from "react";
import type { ComputationRecord } from "../api";

interface Props {
  record: ComputationRecord;
}

export default function ReceiptCard({ record }: Props) {
  const isoStart = new Date(parseInt(record.preCommitHCSConsensusTimestamp))
    .toISOString()
    .split("T")[1]
    .substring(0, 8);
  const isoEnd = new Date(parseInt(record.postAnchorHCSConsensusTimestamp))
    .toISOString()
    .split("T")[1]
    .substring(0, 8);

  return (
    <div className="card receipt-card">
      <div className="receipt-header">
        <span
          className={`badge badge-${record.status === "VERIFIED" ? "green" : "yellow"}`}
        >
          {record.status}
        </span>
        <span className="mono text-sm">{record.recordId.substring(0, 8)}…</span>
      </div>

      <div className="receipt-body">
        <p className="receipt-type">{record.computationType}</p>
        <p className="receipt-algo">
          Ver {record.algorithmVersion}: {record.algorithmHash.substring(0, 12)}
          …
        </p>
        <p className="receipt-summary text-sm">
          {record.resultSummary.substring(0, 60)}…
        </p>
      </div>

      <div className="receipt-timestamps">
        <div>
          <span className="label">Pre-Commit</span>
          <span className="time mono">{isoStart}</span>
        </div>
        <div>
          <span className="label">Post-Anchor</span>
          <span className="time mono">{isoEnd}</span>
        </div>
        <div>
          <span className="label">Duration</span>
          <span className="time">{record.executionDurationMs}ms</span>
        </div>
      </div>

      <div className="receipt-hcs">
        <code className="mono text-xs">
          Pre-Seq: {record.preCommitHCSSequence} → Post-Seq:{" "}
          {record.postAnchorHCSSequence}
        </code>
      </div>
    </div>
  );
}
