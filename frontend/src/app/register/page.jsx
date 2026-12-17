"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Card from "../../components/Card";
import FormInput from "../../components/FormInput";
import Loader from "../../components/Loader";
import SpeculaLogo from "../../components/SpeculaLogo";
import { useAuth } from "../../hooks/useAuth";
import { apiFetch } from "../../lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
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
    if (!name.trim()) {
      nextErr.name = "Name is required";
    }
    if (!email.trim() || !email.includes("@")) {
      nextErr.email = "Enter a valid email address";
    }
    const hasLetter = /[a-zA-Z]/.test(password);
    const hasNum = /[0-9]/.test(password);
    if (password.length < 6 || !hasLetter || !hasNum) {
      nextErr.password = "Min 6 chars with at least 1 letter and 1 number";
    }
    if (confirmPassword !== password) {
      nextErr.confirmPassword = "Passwords do not match";
    }
    setFieldErr(nextErr);
    return Object.keys(nextErr).length === 0;
  }

  async function handleRegister(e) {
    e.preventDefault();
    setErr("");
    if (!validate()) return;

    setLoading(true);
    try {
      await apiFetch("/register", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
        }),
      });
      router.push("/login");
    } catch (error) {
      setErr(error.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  if (authLoading || user) {
    return <Loader loading={true} />;
  }

  return (
    <div className="auth-box">
      <Card title="Create Specula Account" subtitle="First registered user automatically becomes admin">
        <div style={{ marginBottom: "14px" }}>
          <SpeculaLogo size={40} />
        </div>
        {err && <div className="alert-err">{err}</div>}
        <form onSubmit={handleRegister}>
          <FormInput
            label="Full Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            error={fieldErr.name}
          />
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
            placeholder="Min 6 chars, 1 letter & 1 number"
            error={fieldErr.password}
          />
          <FormInput
            label="Confirm Password"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter password"
            error={fieldErr.confirmPassword}
          />
          <button type="submit" className="btn btn-red btn-pill" style={{ width: "100%" }} disabled={loading}>
            {loading ? "Creating account..." : "Register"}
          </button>
        </form>
        <p style={{ marginTop: "14px", fontSize: "0.86rem" }}>
          Already have an account? <Link href="/login" style={{ color: "#ff0000" }}>Sign in</Link>
        </p>
      </Card>
    </div>
  );
}
