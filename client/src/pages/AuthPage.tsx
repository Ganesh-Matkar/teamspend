import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router";
import { ErrorText } from "../components/ui";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { User } from "../lib/types";

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const { user, signIn } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const isLogin = mode === "login";

  const submit = useMutation({
    mutationFn: () =>
      api<{ token: string; user: User }>(`/auth/${mode}`, {
        body: isLogin ? { email: form.email, password: form.password } : form,
      }),
    onSuccess: ({ token, user }) => signIn(token, user),
  });

  if (user) return <Navigate to="/" replace />;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit.mutate();
  };
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value });

  return (
    <div className="mx-auto max-w-sm pt-8">
      <h1 className="text-2xl font-semibold">{isLogin ? "Welcome back" : "Create your account"}</h1>
      <p className="mt-1 text-sm text-slate-500">
        {isLogin ? "Sign in to track and approve team expenses." : "Start a workspace and invite your team."}
      </p>
      <form onSubmit={onSubmit} className="card mt-6 space-y-4 p-6">
        {!isLogin && (
          <div>
            <label className="label" htmlFor="name">Name</label>
            <input id="name" className="input" value={form.name} onChange={set("name")} required />
          </div>
        )}
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" className="input" value={form.email} onChange={set("email")} required />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            className="input"
            minLength={isLogin ? undefined : 8}
            value={form.password}
            onChange={set("password")}
            required
          />
        </div>
        <ErrorText error={submit.error} />
        <button className="btn-primary w-full" disabled={submit.isPending}>
          {submit.isPending ? "Please wait…" : isLogin ? "Sign in" : "Create account"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-slate-500">
        {isLogin ? "New here? " : "Already have an account? "}
        <Link className="font-medium text-indigo-600" to={isLogin ? "/register" : "/login"}>
          {isLogin ? "Create an account" : "Sign in"}
        </Link>
      </p>
      {isLogin && (
        <p className="mt-6 rounded-lg bg-slate-100 p-3 text-xs text-slate-600">
          Demo (after <code>npm run seed</code>): admin@demo.dev, manager@demo.dev or member@demo.dev, password{" "}
          <code>password123</code>
        </p>
      )}
    </div>
  );
}
