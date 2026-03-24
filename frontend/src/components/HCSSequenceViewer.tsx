import React from "react";

interface Props {
  sequence: string;
  timestamp: string;
  explorerUrl?: string;
}

export default function HCSSequenceViewer({
  sequence,
  timestamp,
  explorerUrl,
}: Props) {
  const ts = new Date(parseInt(timestamp));

  return (
    <div className="hcs-viewer">
      <h4>Hedera Consensus Service Proof</h4>
      <div className="hcs-record">
        <div className="hcs-field">
          <span className="hcs-label">HCS Sequence Number</span>
          <span className="hcs-value mono">{sequence}</span>
        </div>
        <div className="hcs-field">
          <span className="hcs-label">Consensus Timestamp</span>
          <span className="hcs-value mono">{ts.toISOString()}</span>
        </div>
        <div className="hcs-field">
          <span className="hcs-label">Human Readable</span>
          <span className="hcs-value">{ts.toLocaleString()} UTC</span>
        </div>
      </div>
      {explorerUrl && (
        <a
          href={explorerUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-sm btn-outline"
        >
          View on Hashscan →
        </a>
      )}
    </div>
  );
}
