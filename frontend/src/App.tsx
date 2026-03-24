import React from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Navigate,
} from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import Verifier from "./pages/Verifier";
import AuditView from "./pages/AuditView";
import B2BVerification from "./pages/B2BVerification";

export default function App() {
  return (
    <BrowserRouter>
      <div className="app-shell">
        <header className="app-header">
          <div className="header-brand">
            <span className="brand-icon">◆</span>
            <h1 className="brand-title">CONSENSUS</h1>
            <span className="brand-tag">
              Verifiable Computation Receipts on Hedera
            </span>
          </div>
          <nav className="header-nav">
            <NavLink to="/" end className={navCls}>
              Dashboard
            </NavLink>
            <NavLink to="/verify" className={navCls}>
              Verify
            </NavLink>
            <NavLink to="/audit" className={navCls}>
              Audit
            </NavLink>
            <NavLink to="/b2b" className={navCls}>
              Cross-Bank
            </NavLink>
          </nav>
          <div className="header-badge">
            <span className="badge badge-green">DEMO MODE</span>
          </div>
        </header>

        <main className="app-main">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/verify" element={<Verifier />} />
            <Route path="/audit" element={<AuditView />} />
            <Route path="/b2b" element={<B2BVerification />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        <footer className="app-footer">
          <span>CONSENSUS © 2025 — Hedera Hello Future: Apex Hackathon</span>
          <span className="footer-powered">
            Powered by Hedera Consensus Service
          </span>
        </footer>
      </div>
    </BrowserRouter>
  );
}

function navCls({ isActive }: { isActive: boolean }) {
  return `nav-link${isActive ? " nav-link-active" : ""}`;
}
