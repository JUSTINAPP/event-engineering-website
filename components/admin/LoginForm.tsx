"use client";

import { useActionState } from "react";
import { sendLink } from "@/lib/admin/login";

export function LoginForm() {
  const [state, action, pending] = useActionState(sendLink, {});
  if (state.message) return <p role="status">{state.message}</p>;
  return (
    <form action={action} className="admin__form">
      <label>
        Email
        <input name="email" type="email" autoComplete="email" required />
      </label>
      {state.error && (
        <p role="alert" className="admin__error">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Email me a sign-in link"}
      </button>
    </form>
  );
}
