"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";

const ROLE_OPTIONS = ["student", "instructor"] as const;

type Role = (typeof ROLE_OPTIONS)[number];

type Mode = "login" | "signup";

const TaglineIcon = ({ mode }: { mode: Mode }) => {
  if (mode === "signup") {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-emerald-200">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-emerald-400/40 bg-emerald-400/10">
          <svg
            viewBox="0 0 24 24"
            aria-hidden
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 4h8a4 4 0 0 1 4 4v12H8a4 4 0 0 0-4 4V4z" />
            <path d="M16 8h4v12a4 4 0 0 1-4-4V8z" />
            <path d="M8 9h5" />
            <path d="M8 13h5" />
          </svg>
        </span>
        <div>
          <p className="text-sm font-semibold">LearnTrack</p>
          <p className="text-xs text-emerald-100/80">
            Build client-ready skills, one lesson at a time.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-900/70 px-4 py-3 text-slate-200">
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-slate-950">
        <svg
          viewBox="0 0 24 24"
          aria-hidden
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 19a8 8 0 0 1 16 0" />
          <circle cx="12" cy="9" r="3" />
          <path d="M17 8l3-3" />
          <path d="M20 5h-3" />
        </svg>
      </span>
      <div>
        <p className="text-sm font-semibold">LearnTrack</p>
        <p className="text-xs text-slate-400">
          Calm, structured learning for client-driven teams.
        </p>
      </div>
    </div>
  );
};

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<Role>("student");
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setMessage(null);
    setLoading(true);

    try {
      if (mode === "login") {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) throw error;

        if (data.user) {
          router.replace("/dashboard");
          return;
        }

        setMessage("Logged in successfully.");
        return;
      }

      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            name: fullName.trim(),
            role,
          },
        },
      });

      if (signUpError) throw signUpError;

      setMessage("Account created. Check your email to confirm your account.");
    } catch (error) {
      if (error instanceof Error) {
        setMessage(error.message);
      } else {
        setMessage("Something went wrong.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950 px-6 py-12 text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 right-[-10%] h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="absolute bottom-[-10%] left-[-5%] h-80 w-80 rounded-full bg-slate-700/20 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(15,23,42,0.35),transparent_45%)]" />
      </div>
      <div className="relative w-full max-w-md rounded-3xl border border-white/10 bg-slate-900/70 p-8 shadow-[0_20px_70px_-40px_rgba(15,23,42,0.9)]">
        <div className="space-y-3">
          <p className="text-xs uppercase tracking-[0.4em] text-emerald-300/80">
            LearnTrack
          </p>
          <h1 className="text-3xl font-semibold">
            {mode === "login" ? "Welcome back" : "Create your account"}
          </h1>
          <p className="text-sm text-slate-300">
            {mode === "login"
              ? "Sign in to manage your courses and track student progress."
              : "Join to access client communication and stakeholder mastery tracks."}
          </p>
          <TaglineIcon mode={mode} />
        </div>

        <div className="mt-6 inline-flex rounded-full border border-white/10 bg-slate-800 p-1 text-xs">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`rounded-full px-4 py-2 transition ${
              mode === "login"
                ? "bg-emerald-400 text-slate-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => setMode("signup")}
            className={`rounded-full px-4 py-2 transition ${
              mode === "signup"
                ? "bg-emerald-400 text-slate-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            Sign up
          </button>
        </div>

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          {mode === "signup" && (
            <div className="space-y-2">
              <label className="text-sm text-slate-200" htmlFor="fullName">
                Full name
              </label>
              <input
                id="fullName"
                type="text"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Jordan Lee"
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm text-slate-200" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              required
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm text-slate-200" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>

          {mode === "signup" && (
            <div className="space-y-2">
              <label className="text-sm text-slate-200" htmlFor="role">
                Role
              </label>
              <select
                id="role"
                value={role}
                onChange={(event) => setRole(event.target.value as Role)}
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-sm text-white focus:border-emerald-400 focus:outline-none"
              >
                {ROLE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-emerald-400 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {loading
              ? "Please wait..."
              : mode === "login"
              ? "Login"
              : "Create account"}
          </button>
        </form>

        {message && (
          <p className="mt-4 rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-sm text-slate-200">
            {message}
          </p>
        )}

        <p className="mt-6 text-xs text-slate-400">
          By continuing, you agree to our Terms and Privacy Policy.
        </p>
      </div>
    </div>
  );
}
