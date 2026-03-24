import React from "react";
import { useDemo, useInstitutions } from "../hooks";
import CrossBankDemo from "../components/CrossBankDemo";

interface DemoScenario {
  id: string;
  name: string;
  desc: string;
  color: string;
}

const SCENARIOS: DemoScenario[] = [
  {
    id: "scenario-single-audit",
    name: "Single Audit",
    desc: "Verify a pre-staged computation from First National Bank.",
    color: "blue",
  },
  {
    id: "scenario-cross-institution",
    name: "Cross-Institution",
    desc: "Run full Bank A → Bank B verification flow.",
    color: "green",
  },
  {
    id: "scenario-tamper-attempt",
    name: "Tamper Attempt",
    desc: "See how CONSENSUS detects tampered records.",
    color: "red",
  },
  {
    id: "scenario-integrity-scores",
    name: "Integrity Scores",
    desc: "Compute and display integrity metrics.",
    color: "purple",
  },
];

export default function B2BVerification() {
  const { institutions } = useInstitutions();
  const { output, running, error, scenario, run } = useDemo();

  return (
    <div className="page-b2b">
      <section className="section">
        <h2 className="section-title">Cross-Bank Demo Scenarios</h2>
        <p className="text-muted" style={{ marginBottom: "1.5rem" }}>
          Run live demonstrations of CONSENSUS capabilities. Each scenario
          executes against the Hedera Consensus Service network and produces a
          verifiable audit trail.
        </p>

        <div className="scenario-grid">
          {SCENARIOS.map((s) => (
            <button
              key={s.id}
              className={`card scenario-card scenario-${s.color}${running && scenario === s.id ? " running" : ""}`}
              onClick={() => run(s.id)}
              disabled={running}
            >
              <h4 className="scenario-name">{s.name}</h4>
              <p className="scenario-desc">{s.desc}</p>
              {running && scenario === s.id && (
                <div className="scenario-spinner">⠿ Running…</div>
              )}
            </button>
          ))}
        </div>

        {error && <div className="error-banner">{error}</div>}
      </section>

      {/* Live demo output */}
      {output && (
        <section className="section demo-output">
          <h3>Demo Output: {scenario}</h3>
          <pre className="output-pre">
            {JSON.stringify(output, null, 2).substring(0, 2000)}
            {JSON.stringify(output, null, 2).length > 2000 && "\n… (truncated)"}
          </pre>
        </section>
      )}

      {/* Cross-bank demo component */}
      {institutions.length >= 2 && (
        <CrossBankDemo bankA={institutions[0]} bankB={institutions[1]} />
      )}

      {/* Key highlights */}
      <section className="section">
        <h2 className="section-title">Key Features Demonstrated</h2>
        <div className="feature-list">
          <FeatureItem
            title="Two-Phase Commitment"
            desc="Pre-execution commitments prevent post-computation tampering. All anchored on HCS."
          />
          <FeatureItem
            title="Immutable Audit Trail"
            desc="Every computation is independently verifiable against Hedera's sequential ledger."
          />
          <FeatureItem
            title="Integrity Scores"
            desc="4-metric scoring: pre-commit compliance, algo stability, reveal consistency, timeliness."
          />
          <FeatureItem
            title="Cross-Institution Trust"
            desc="Bank A can audit Bank B's computations — no shared infrastructure required."
          />
          <FeatureItem
            title="Institutional Grade"
            desc="Designed for regulatory submission. FINRA, SEC, and Basel III compatible."
          />
          <FeatureItem
            title="Cost Economics"
            desc="HCS: $0.0001/msg. Competitors: 1000x more expensive. See Dashboard."
          />
        </div>
      </section>
    </div>
  );
}

function FeatureItem({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="feature-item">
      <h4>{title}</h4>
      <p>{desc}</p>
    </div>
  );
}
