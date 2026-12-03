import { HONEYPOT } from "@/lib/forms/validate";

/** Spam trap: off-screen and hidden from screen readers and keyboards, so only bots fill it in. */
export function Honeypot() {
  return (
    <div className="form-trap" aria-hidden="true">
      <label>
        Leave this empty
        <input type="text" name={HONEYPOT} tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  );
}
