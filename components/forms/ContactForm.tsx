"use client";

import { useId } from "react";

type Props = { fields?: string[]; submitLabel?: string };

/**
 * UI only. TODO: submit to a Server Action / Supabase and handle errors + success.
 * As on the live site the field names show as placeholders; the labels stay for screen readers.
 */
export function ContactForm({ fields = ["Name", "Email Address", "Message"], submitLabel = "Send" }: Props) {
  const id = useId();
  return (
    <form
      className="contact-form"
      onSubmit={(e) => {
        e.preventDefault(); // not connected yet
      }}
    >
      {fields.map((label) => {
        const name = label.toLowerCase().replace(/[^a-z]+/g, "-");
        const fieldId = `${id}-${name}`;
        const isMessage = /message/i.test(label);
        const isEmail = /email/i.test(label);
        return (
          <p key={label} className="contact-form__field">
            <label htmlFor={fieldId} className="visually-hidden">
              {label}
            </label>
            {isMessage ? (
              <textarea id={fieldId} name={name} placeholder={label} required />
            ) : (
              <input
                id={fieldId}
                name={name}
                type={isEmail ? "email" : "text"}
                placeholder={label}
                autoComplete={isEmail ? "email" : /name/i.test(label) ? "name" : undefined}
                required
              />
            )}
          </p>
        );
      })}
      <div className="contact-form__submit">
        <button type="submit" className="button">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
