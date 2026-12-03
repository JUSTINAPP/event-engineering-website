/** What a form action returns to the form (via useActionState). */
export type FormState = {
  status: "idle" | "error" | "success" | "disabled";
  /** A message for the whole form */
  message?: string;
  /** Messages per field name */
  errors?: Record<string, string>;
  /** What was submitted, to refill the form after an error */
  values?: Record<string, string>;
};

export const initialFormState: FormState = { status: "idle" };
