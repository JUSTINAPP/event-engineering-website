"use client";

import { useActionState, useId } from "react";
import { subscribeNewsletter } from "@/lib/forms/actions";
import { initialFormState } from "@/lib/forms/state";
import { Honeypot } from "./Honeypot";

/** Newsletter sign-up. Saves to Supabase and emails the team; shown disabled until the env vars exist. */
export function NewsletterForm({ text, enabled }: { text?: string; enabled: boolean }) {
  const id = useId();
  const [state, action, pending] = useActionState(subscribeNewsletter, initialFormState);
  const disabled = !enabled || state.status === "disabled";
  const error = state.errors?.email;
  if (state.status === "success") {
    return (
      <div className="newsletter" role="status">
        {text && <p>{text}</p>}
        <p className="form-status">Thanks, you&apos;re signed up.</p>
      </div>
    );
  }
  return (
    <form className="newsletter" action={action}>
      {text && <p>{text}</p>}
      <fieldset className="newsletter__row" disabled={disabled || pending}>
        <label htmlFor={id} className="visually-hidden">
          Email
        </label>
        <input
          id={id}
          type="email"
          name="email"
          placeholder="Email"
          autoComplete="email"
          maxLength={254}
          required
          defaultValue={state.values?.email}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-status`}
        />
        <Honeypot />
        <button type="submit" className="button">
          {pending ? "Signing up…" : "Sign up"}
        </button>
      </fieldset>
      <p id={`${id}-status`} className="form-status" role="status">
        {disabled ? "Newsletter sign-ups aren't open yet." : (error ?? state.message)}
      </p>
    </form>
  );
}
