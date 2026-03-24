import React from "react";
import type { VerificationResult } from "../api";

interface Props {
  result: VerificationResult;
}

export default function TamperDetector({ result }: Props) {
  return (
    <div className="tamper-alert">
      <div className="tamper-icon">⚠️</div>
      <div className="tamper-content">
        <h4 className="tamper-title">TAMPER DETECTED</h4>
        <p className="tamper-message">{result.integrityMessage}</p>
        <div className="tamper-analysis">
          <p>
            <strong>Analysis:</strong> The record's input commitment hash does
            not match the declared inputs. This computation may have been
            modified after the initial pre-commitment was anchored on Hedera
            Consensus Service.
          </p>
          <p>
            <strong>Action:</strong> This record should not be used in
            regulatory submissions or risk calculations. Re-execution under
            CONSENSUS is required.
          </p>
        </div>
      </div>
    </div>
  );
}
