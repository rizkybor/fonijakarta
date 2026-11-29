"use client";

import { useActionState } from "react";
import { LogIn, Loader2 } from "lucide-react";
import { signIn, type LoginState } from "./actions";

const inputClass =
  "w-full px-5 py-4 bg-slate-50 rounded-2xl border border-slate-200 focus:bg-white focus:ring-2 focus:ring-foni-navy/20 focus:border-foni-navy outline-none transition-all text-slate-700 font-medium";

export default function LoginForm({
  next,
  initialError,
}: {
  next?: string;
  initialError?: string;
}) {
  const [state, action, pending] = useActionState<LoginState, FormData>(
    signIn,
    undefined,
  );
  const error = state?.error ?? initialError;

  return (
    <form action={action} className="space-y-5">
      {next ? <input type="hidden" name="next" value={next} /> : null}

      <div className="space-y-2">
        <label htmlFor="email" className="text-xs font-bold text-slate-400 uppercase tracking-widest">
          Email
        </label>
        <input id="email" name="email" type="email" autoComplete="email" required className={inputClass} />
      </div>

      <div className="space-y-2">
        <label htmlFor="password" className="text-xs font-bold text-slate-400 uppercase tracking-widest">
          Kata sandi
        </label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </div>

      {error ? (
        <p role="alert" className="text-sm font-medium text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="w-full inline-flex items-center justify-center gap-2 px-6 py-4 rounded-2xl bg-foni-navy text-white font-bold hover:bg-foni-stardust disabled:opacity-60 transition-colors"
      >
        {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
        Masuk
      </button>
    </form>
  );
}
