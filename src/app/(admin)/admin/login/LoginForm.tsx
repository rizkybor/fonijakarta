"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import FormField, { inputClass } from "@/components/admin/FormField";
import { Button, Notice } from "@/components/admin/ui";
import { signIn, type LoginState } from "./actions";

export default function LoginForm({ next, initialError }: { next?: string; initialError?: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, undefined);
  const error = state?.error ?? initialError;

  return (
    <form action={action} className="space-y-4" noValidate={false}>
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <FormField label="Email" htmlFor="email" required>
        <input id="email" name="email" type="email" autoComplete="email" required autoFocus className={inputClass} />
      </FormField>
      <FormField label="Kata sandi" htmlFor="password" required>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </FormField>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <Button type="submit" disabled={pending} className="mt-2 w-full">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Masuk
      </Button>
    </form>
  );
}
