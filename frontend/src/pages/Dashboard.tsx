import React, { useEffect, useState } from "react";
import { useInstitutions, useRecords, usePlatformStats } from "../hooks";
import IntegrityScoreGauge from "../components/IntegrityScoreGauge";
import ReceiptCard from "../components/ReceiptCard";
import type { Institution } from "../api";

export default function Dashboard() {
  const { institutions, loading: instLoading } = useInstitutions();
  const { stats, costs, loading: statsLoading } = usePlatformStats();
  const [selectedInst, setSelectedInst] = useState<Institution | null>(null);
  const { records, loading: recsLoading } = useRecords(
    selectedInst?.institutionId ?? null,
  );

  useEffect(() => {
    if (institutions.length > 0 && !selectedInst) {
      setSelectedInst(institutions[0]);
    }
  }, [institutions, selectedInst]);

  return (
    <div className="page-dashboard">
      <section className="section">
        <h2 className="section-title">Platform Overview</h2>
        {statsLoading ? (
          <div className="loading-bar" />
        ) : stats ? (
          <div className="stats-grid">
            <StatBox label="Total Records" value={stats.totalRecords} />
            <StatBox label="Institutions" value={stats.totalInstitutions} />
            <StatBox
              label="Avg Integrity"
              value={`${(stats.avgIntegrityScore / 100).toFixed(1)}%`}
            />
            <StatBox label="HCS Messages" value={stats.hcsMessagesPublished} />
            <StatBox
              label="HCS Fees"
              value={`$${stats.costToDate.hcsFeesUSD.toFixed(4)}`}
            />
            <StatBox
              label="HBAR Cost"
              value={`${stats.costToDate.hbarCost.toFixed(4)} ℏ`}
            />
          </div>
        ) : null}
      </section>

      {/* Institution selector */}
      <section className="section">
        <h2 className="section-title">Institutions</h2>
        {instLoading ? (
          <div className="loading-bar" />
        ) : (
          <div className="institution-cards">
            {institutions.map((inst) => (
              <button
                key={inst.institutionId}
                className={`card institution-card${selectedInst?.institutionId === inst.institutionId ? " selected" : ""}`}
                onClick={() => setSelectedInst(inst)}
              >
                <div className="inst-header">
                  <h3>{inst.name}</h3>
                  <span className="badge badge-blue">
                    {inst.totalComputations} records
                  </span>
                </div>
                <p className="mono text-sm">{inst.hcsTopicId}</p>
                {inst.integrityScore && (
                  <IntegrityScoreGauge
                    score={inst.integrityScore.score}
                    label={inst.integrityScore.scoreLabel}
                    compact
                  />
                )}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Cost comparison */}
      {costs.length > 0 && (
        <section className="section">
          <h2 className="section-title">Cost Economics: HCS vs Alternatives</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Records/Day</th>
                  <th>HCS Cost (USD)</th>
                  <th>HBAR</th>
                  {costs[0]?.comparison &&
                    Object.keys(costs[0].comparison).map((k) => (
                      <th key={k}>{k}</th>
                    ))}
                </tr>
              </thead>
              <tbody>
                {costs.map((row, i) => (
                  <tr key={i}>
                    <td className="mono">
                      {row.recordsPerDay.toLocaleString()}
                    </td>
                    <td className="mono text-green">
                      ${row.hcsFeesUSD.toFixed(4)}
                    </td>
                    <td className="mono">{row.hbarCost.toFixed(4)}</td>
                    {row.comparison &&
                      Object.values(row.comparison).map((v, j) => (
                        <td key={j} className="mono">
                          {v}
                        </td>
                      ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Recent records for selected institution */}
      {selectedInst && (
        <section className="section">
          <h2 className="section-title">
            Recent Computations — {selectedInst.name}
          </h2>
          {recsLoading ? (
            <div className="loading-bar" />
          ) : records.length === 0 ? (
            <p className="text-muted">No records yet.</p>
          ) : (
            <div className="receipt-grid">
              {records.slice(0, 20).map((r) => (
                <ReceiptCard key={r.recordId} record={r} />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="stat-box">
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}
