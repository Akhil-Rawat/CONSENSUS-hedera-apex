import React from "react";
import type { Institution } from "../api";

interface Props {
  bankA: Institution;
  bankB: Institution;
}

export default function CrossBankDemo({ bankA, bankB }: Props) {
  return (
    <section className="section cross-bank-demo">
      <h2 className="section-title">Cross-Institution Verification Demo</h2>
      <p className="text-muted" style={{ marginBottom: "1.5rem" }}>
        A computation from Bank A can be independently verified by Bank B —
        without sharing underlying algorithms, data, or shared infrastructure.
      </p>

      <div className="cross-bank-flow">
        {/* Bank A Column */}
        <div className="bank-column">
          <div className="bank-header bank-header-a">
            <h4>{bankA.name}</h4>
            <span className="badge badge-blue">Originator</span>
          </div>

          <div className="flow-step">
            <div className="step-number">1</div>
            <div className="step-content">
              <p className="step-title">Pre-Execution Commitment</p>
              <p className="step-desc">
                Bank A hashes credit inputs, publishes to HCS
              </p>
            </div>
          </div>

          <div className="flow-step">
            <div className="step-number">2</div>
            <div className="step-content">
              <p className="step-title">Run Credit Model</p>
              <p className="step-desc">Execute proprietary algorithm</p>
            </div>
          </div>

          <div className="flow-step">
            <div className="step-number">3</div>
            <div className="step-content">
              <p className="step-title">Post-Execution Anchor</p>
              <p className="step-desc">
                Encrypt result, link to pre-commit, publish to HCS
              </p>
            </div>
          </div>
        </div>

        {/* Arrow */}
        <div className="cross-bank-arrow">
          <div className="arrow-line" />
          <div className="arrow-label">HCS Sequence Numbers</div>
        </div>

        {/* Bank B Column */}
        <div className="bank-column">
          <div className="bank-header bank-header-b">
            <h4>{bankB.name}</h4>
            <span className="badge badge-purple">Verifier</span>
          </div>

          <div className="flow-step">
            <div className="step-number">4</div>
            <div className="step-content">
              <p className="step-title">Fetch HCS Messages</p>
              <p className="step-desc">
                Retrieve pre & post records from ledger
              </p>
            </div>
          </div>

          <div className="flow-step">
            <div className="step-number">5</div>
            <div className="step-content">
              <p className="step-title">Verify Integrity</p>
              <p className="step-desc">Check pre-commit ← post-anchor link</p>
            </div>
          </div>

          <div className="flow-step">
            <div className="step-number">6</div>
            <div className="step-content">
              <p className="step-title">Publish Audit Trail</p>
              <p className="step-desc">Document verification to HCS</p>
            </div>
          </div>
        </div>
      </div>

      <div className="cross-bank-key-points">
        <div className="key-point">
          <h5>🔐 Cryptographic Proof</h5>
          <p>
            No algorithm disclosure. Verification is purely on commitment
            integrity.
          </p>
        </div>
        <div className="key-point">
          <h5>⏱️ Temporal Ordering</h5>
          <p>
            HCS guarantees that Bank A's pre-commit was published before the
            post-anchor.
          </p>
        </div>
        <div className="key-point">
          <h5>🏦 Regulatory Ready</h5>
          <p>
            Independent verification enables FINRA, SEC, and Basel III
            compliance.
          </p>
        </div>
      </div>
    </section>
  );
}
