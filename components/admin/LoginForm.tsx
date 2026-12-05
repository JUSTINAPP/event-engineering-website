"use client";

import { useActionState } from "react";
import { sendLink } from "@/lib/admin/login";

export function LoginForm() {
  const [state, action, pending] = useActionState(sendLink, {});
  if (state.message) {
    return (
      <p role="status" className="admin__good">
        {state.message}
      </p>
    );
  }
  return (
    <form action={action} className="admin__form">
      <p className="admin__help">We’ll email you a link. There’s no password.</p>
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
