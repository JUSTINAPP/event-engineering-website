"use client";

import { useId } from "react";

type Props = { fields?: string[]; submitLabel?: string };

/** UI only. TODO: submit to a Server Action / Supabase and handle errors + success. */
export function ContactForm({ fields = ["Name", "Email Address", "Message"], submitLabel = "Send" }: Props) {
  const id = useId();
  return (
    <form
      className="form"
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
          <div key={label} className="form__field">
            <label htmlFor={fieldId}>{label}</label>
            {isMessage ? (
              <textarea id={fieldId} name={name} rows={6} required />
            ) : (
              <input
                id={fieldId}
                name={name}
                type={isEmail ? "email" : "text"}
                autoComplete={isEmail ? "email" : /name/i.test(label) ? "name" : undefined}
                required
              />
            )}
          </div>
        );
      })}
      <button type="submit" className="button">
        {submitLabel}
      </button>
    </form>
  );
}
