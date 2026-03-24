import React from "react";

interface Record {
  hcsSequence: string;
  computationType: string;
  status: string;
  flag?: string;
}

interface Props {
  records: Record[];
}

const STATUS_COLORS: Record<string, string> = {
  VERIFIED: "#00ff00",
  TAMPERED: "#ff0000",
  INCOMPLETE: "#ffff00",
  NOT_FOUND: "#888888",
};

export default function ComplianceTimeline({ records }: Props) {
  return (
    <div className="timeline">
      {records.map((r, i) => {
        const color = STATUS_COLORS[r.status] || "#888888";
        return (
          <div
            key={i}
            className="timeline-item"
            style={{ borderLeftColor: color }}
          >
            <div className="timeline-dot" style={{ backgroundColor: color }} />
            <div className="timeline-content">
              <div className="timeline-header">
                <span className="mono text-sm">Seq {r.hcsSequence}</span>
                <span
                  className="badge"
                  style={{ backgroundColor: color, color: "#000" }}
                >
                  {r.status}
                </span>
              </div>
              <p className="timeline-type">{r.computationType}</p>
              {r.flag && <p className="timeline-flag">⚠️ {r.flag}</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
