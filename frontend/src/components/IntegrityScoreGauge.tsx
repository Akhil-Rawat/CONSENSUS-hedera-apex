import React from "react";

interface Props {
  score: number; // 0-10000 basis points
  label: "EXCELLENT" | "GOOD" | "FAIR" | "POOR";
  compact?: boolean;
}

export default function IntegrityScoreGauge({ score, label, compact }: Props) {
  const percent = (score / 10000) * 100;
  const gaugeColor =
    score >= 9000
      ? "#00ff00"
      : score >= 7500
        ? "#ffff00"
        : score >= 5000
          ? "#ff8800"
          : "#ff0000";

  const labelColor =
    label === "EXCELLENT"
      ? "badge-green"
      : label === "GOOD"
        ? "badge-blue"
        : label === "FAIR"
          ? "badge-yellow"
          : "badge-red";

  if (compact) {
    return (
      <div className="score-compact">
        <div
          className="score-bar"
          style={{ width: `${percent}%`, backgroundColor: gaugeColor }}
        />
        <span className={`badge ${labelColor}`}>
          {(score / 100).toFixed(1)}%
        </span>
      </div>
    );
  }

  return (
    <div className="score-gauge">
      <div className="gauge-visual">
        <svg viewBox="0 0 200 120" width="200" height="120">
          {/* Background arc */}
          <path
            d="M 40 100 A 60 60 0 0 1 160 100"
            stroke="#333333"
            strokeWidth="12"
            fill="none"
            strokeLinecap="round"
          />
          {/* Progress arc */}
          <path
            d={arcPath(40, 100, 60, (percent / 100) * 180)}
            stroke={gaugeColor}
            strokeWidth="12"
            fill="none"
            strokeLinecap="round"
          />
          {/* Center text */}
          <text
            x="100"
            y="60"
            textAnchor="middle"
            fontSize="28"
            fontWeight="bold"
            fill={gaugeColor}
          >
            {(score / 100).toFixed(1)}%
          </text>
          <text x="100" y="85" textAnchor="middle" fontSize="12" fill="#888888">
            Integrity Score
          </text>
        </svg>
      </div>
      <div className="gauge-label">
        <span className={`badge ${labelColor}`}>{label}</span>
      </div>
    </div>
  );
}

function arcPath(x: number, y: number, radius: number, angle: number): string {
  const radians = (angle * Math.PI) / 180;
  const x1 = x + radius * Math.cos(Math.PI);
  const y1 = y + radius * Math.sin(Math.PI);
  const x2 = x + radius * Math.cos(Math.PI - radians);
  const y2 = y + radius * Math.sin(Math.PI - radians);
  const largeArc = angle > 90 ? 1 : 0;
  return `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 0 ${x2} ${y2}`;
}
