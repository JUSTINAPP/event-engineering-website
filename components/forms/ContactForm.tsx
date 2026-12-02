"use client";

import { useActionState, useId } from "react";
import { submitContact } from "@/lib/forms/actions";
import { initialFormState } from "@/lib/forms/state";
import { fieldName } from "@/lib/forms/validate";
import { SITE } from "@/lib/content/site";
import { Honeypot } from "./Honeypot";

type Props = { fields?: string[]; submitLabel?: string; enabled: boolean };

/**
 * Contact form. Saves to Supabase and emails the team (lib/forms/actions.ts),
 * then goes to /thank-you/ as on the old site. Shown disabled until the env vars exist.
 * As on the live site the field names show as placeholders; the labels stay for screen readers.
 */
export function ContactForm({ fields = ["Name", "Email Address", "Message"], submitLabel = "Send", enabled }: Props) {
  const id = useId();
  const [state, action, pending] = useActionState(submitContact, initialFormState);
  const disabled = !enabled || state.status === "disabled";
  return (
    <form className="contact-form" action={action} aria-describedby={`${id}-status`}>
      <fieldset disabled={disabled || pending}>
        {fields.map((label) => {
          const name = fieldName(label);
          const fieldId = `${id}-${name}`;
          const error = state.errors?.[name];
          const common = {
            id: fieldId,
            name,
            placeholder: label,
            required: true,
            defaultValue: state.values?.[name],
            "aria-invalid": error ? true : undefined,
            "aria-describedby": error ? `${fieldId}-error` : undefined,
          };
          return (
            <p key={label} className="contact-form__field">
              <label htmlFor={fieldId} className="visually-hidden">
                {label}
              </label>
              {name === "message" ? (
                <textarea {...common} maxLength={5000} />
              ) : (
                <input
                  {...common}
                  type={name === "email" ? "email" : "text"}
                  maxLength={name === "email" ? 254 : 200}
                  autoComplete={name === "email" ? "email" : name === "name" ? "name" : undefined}
                />
              )}
              {error && (
                <span id={`${fieldId}-error`} className="form-error">
                  {error}
                </span>
              )}
            </p>
          );
        })}
        <Honeypot />
        <div className="contact-form__submit">
          <button type="submit" className="button">
            {pending ? "Sending…" : submitLabel}
          </button>
        </div>
      </fieldset>
      <p id={`${id}-status`} className="form-status" role="status">
        {disabled ? (
          <>
            The contact form isn&apos;t switched on yet. Please email <a href={`mailto:${SITE.email}`}>{SITE.email}</a> or call{" "}
            <a href={`tel:${SITE.phone.replace(/\s/g, "")}`}>{SITE.phone}</a>.
          </>
        ) : (
          state.message
        )}
      </p>
    </form>
  );
}
