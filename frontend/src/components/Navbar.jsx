"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import SpeculaLogo from "./SpeculaLogo";

export default function Navbar() {
  const pathname = usePathname();
  const { user, logout } = useAuth(false);

  return (
    <header className="navbar">
      <div className="nav-inner">
        <Link href="/" className="brand">
          <SpeculaLogo size={28} />
          <span>Specula</span>
        </Link>

        <nav className="nav-actions">
          {user ? (
            <>
              <Link href="/dashboard" className={`nav-link ${pathname === "/dashboard" ? "active" : ""}`}>
                Dashboard
              </Link>
              <Link href="/metrics" className={`nav-link ${pathname === "/metrics" ? "active" : ""}`}>
                Metrics
              </Link>
              <Link href="/docs" className={`nav-link ${pathname === "/docs" ? "active" : ""}`}>
                Docs
              </Link>
              <button type="button" className="btn btn-pill" onClick={logout}>
                <LogOut size={15} />
                Logout
              </button>
            </>
          ) : (
            <>
              <Link href="/docs" className={`nav-link ${pathname === "/docs" ? "active" : ""}`}>
                Docs
              </Link>
              <Link href="/login" className="btn btn-pill">
                Sign In
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
