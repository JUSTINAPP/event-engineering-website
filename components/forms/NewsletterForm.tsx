"use client";

import { useId } from "react";

/** UI only. The live site sends sign-ups to Mailchimp. TODO: connect. */
export function NewsletterForm({ text }: { text?: string }) {
  const id = useId();
  return (
    <form
      className="newsletter"
      onSubmit={(e) => {
        e.preventDefault(); // not connected yet
      }}
    >
      {text && <p>{text}</p>}
      <div className="newsletter__row">
        <label htmlFor={id} className="visually-hidden">
          Email
        </label>
        <input id={id} type="email" name="email" placeholder="Email" autoComplete="email" required />
        <button type="submit" className="button">
          Sign up
        </button>
      </div>
    </form>
  );
}
