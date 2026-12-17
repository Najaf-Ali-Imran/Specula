"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Card from "../../components/Card";
import FormInput from "../../components/FormInput";
import Loader from "../../components/Loader";
import SpeculaLogo from "../../components/SpeculaLogo";
import { useAuth } from "../../hooks/useAuth";
import { setToken } from "../../lib/api";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export default function LoginPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErr, setFieldErr] = useState({});
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!authLoading && user) {
      router.replace("/dashboard");
    }
  }, [authLoading, user, router]);

  function validate() {
    const nextErr = {};
    if (!email.trim() || !email.includes("@")) {
      nextErr.email = "Enter a valid email address";
    }
    if (!password) {
      nextErr.password = "Password is required";
    }
    setFieldErr(nextErr);
    return Object.keys(nextErr).length === 0;
  }

  async function handleLogin(e) {
    e.preventDefault();
    setErr("");
    if (!validate()) return;

    setLoading(true);
    try {
      const body = new URLSearchParams();
      body.append("username", email.trim());
      body.append("password", password);

      const res = await fetch(`${API_URL}/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || "Invalid email or password");
      }

      setToken(data.access_token);
      router.push("/dashboard");
    } catch (error) {
      setErr(error.message || "Login failed");
    } finally {
      setLoading(false);
    }
  }

  if (authLoading || user) {
    return <Loader loading={true} />;
  }

  return (
    <div className="auth-box">
      <Card title="Sign In to Specula" subtitle="Access your protected AI workspace and metrics">
        <div style={{ marginBottom: "14px" }}>
          <SpeculaLogo size={40} />
        </div>
        {err && <div className="alert-err">{err}</div>}
        <form onSubmit={handleLogin}>
          <FormInput
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            error={fieldErr.email}
          />
          <FormInput
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            error={fieldErr.password}
          />
          <button type="submit" className="btn btn-red btn-pill" style={{ width: "100%" }} disabled={loading}>
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>
        <p style={{ marginTop: "14px", fontSize: "0.86rem" }}>
          No account yet? <Link href="/register" style={{ color: "#ff0000" }}>Register here</Link>
        </p>
      </Card>
    </div>
  );
}
