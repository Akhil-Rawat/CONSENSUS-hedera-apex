import React from "react";

interface Props {
  version: string;
  hash: string;
}

const ALGO_NAMES: Record<string, string> = {
  DEMO_CREDIT_MODEL_CODE: "Credit Risk Model",
  DEMO_AML_MODEL_CODE: "AML Screening",
  DEMO_RISK_MODEL_CODE: "Risk Assessment",
  DEMO_COLLATERAL_MODEL_CODE: "Collateral Pricing",
};

export default function AlgorithmBadge({ version, hash }: Props) {
  const name = ALGO_NAMES[version] || version;
  const truncHash = hash.substring(0, 12);

  return (
    <span className="algo-badge">
      <span className="algo-name">{name}</span>
      <span className="algo-hash mono">{truncHash}…</span>
      <span className="algo-ver">
        v{version.split("_")[version.split("_").length - 1]}
      </span>
    </span>
  );
}
