"use client";

import { useRouter } from "next/navigation";
import { useActionState, useId, useRef, useState, type ReactNode } from "react";
import { SITE } from "@/lib/content/site";
import { prepareUploads, submitEnquiry } from "@/lib/forms/actions";
import { fileProblem, fileType, MAX_FILES } from "@/lib/forms/files";
import { initialFormState, type FormState } from "@/lib/forms/state";
import { formValues, PROJECT_TYPES } from "@/lib/forms/validate";
import { Honeypot } from "./Honeypot";

type Field = {
  name: string;
  label: string;
  type: "text" | "email" | "tel" | "date" | "select" | "textarea";
  required?: boolean;
  wide?: boolean;
  autoComplete?: string;
  maxLength?: number;
};

const FIELDS: Field[] = [
  { name: "name", label: "Name", type: "text", required: true, autoComplete: "name", maxLength: 200 },
  { name: "email", label: "Email", type: "email", required: true, autoComplete: "email", maxLength: 254 },
  { name: "phone", label: "Phone", type: "tel", autoComplete: "tel", maxLength: 50 },
  { name: "company", label: "Company", type: "text", autoComplete: "organization", maxLength: 200 },
  { name: "project_type", label: "Project type", type: "select" },
  { name: "location", label: "Project location", type: "text", maxLength: 200 },
  { name: "start_date", label: "Event or install start", type: "date" },
  { name: "end_date", label: "Event or install end", type: "date" },
  { name: "message", label: "Project description", type: "textarea", required: true, wide: true },
];

/**
 * Project enquiry form with drawing uploads (lib/forms/actions.ts). Goes to
 * /thank-you/ when sent. Shown disabled until Supabase is configured.
 */
export function EnquiryForm({ submitLabel = "Send", enabled }: { submitLabel?: string; enabled: boolean }) {
  const id = useId();
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState("");
  // Finished uploads, so trying again after an error doesn't send them twice
  const uploaded = useRef(new Map<File, string>());
  // This enquiry's own id, so sending it again after a dropped connection saves it once. A changed enquiry gets a new one.
  const request = useRef({ sent: "", id: "" });

  async function send(_prev: FormState, data: FormData): Promise<FormState> {
    try {
      const todo = files.filter((f) => !uploaded.current.has(f));
      if (todo.length) {
        const uploads = await prepareUploads(data, todo.map(({ name, size }) => ({ name, size })));
        if (uploads.status === "stop") {
          if (uploads.state.status === "success") router.push("/thank-you/");
          return uploads.state;
        }
        await Promise.all(
          uploads.links.map(async ({ path, url }, i) => {
            const res = await fetch(url, { method: "PUT", headers: { "content-type": fileType(todo[i].name)! }, body: todo[i] });
            if (!res.ok) throw new Error(`Upload failed: ${res.status}`);
            uploaded.current.set(todo[i], path);
          }),
        );
      }
      const sent = JSON.stringify([formValues(data), files.map((f) => uploaded.current.get(f))]);
      // randomUUID needs https, so not when testing from a phone on the local network
      if (request.current.sent !== sent) request.current = { sent, id: crypto.randomUUID?.() ?? "" };
      const state = await submitEnquiry(data, files.map((f) => uploaded.current.get(f)!), request.current.id);
      if (state.status === "success") router.push("/thank-you/");
      return state;
    } catch (e) {
      console.error(e);
      return { status: "error", message: `Sorry, that didn't send. Please try again, or email us at ${SITE.email}.`, values: formValues(data) };
    }
  }
  const [state, action, pending] = useActionState(send, initialFormState);
  const disabled = !enabled || state.status === "disabled";

  function addFiles(added: File[]) {
    const problem = added.map(fileProblem).find(Boolean);
    const next = [...files, ...added.filter((f) => !fileProblem(f))];
    setFileError(problem ?? (next.length > MAX_FILES ? `You can attach up to ${MAX_FILES} files.` : ""));
    setFiles(next.slice(0, MAX_FILES));
  }

  const filesError = fileError || state.errors?.files;
  return (
    <form className="contact-form" action={action} aria-describedby={`${id}-status`}>
      <fieldset disabled={disabled || pending}>
        <div className="contact-form__grid">
          {FIELDS.map((f) => (
            <FormField key={f.name} field={f} id={`${id}-${f.name}`} value={state.values?.[f.name]} error={state.errors?.[f.name]} />
          ))}
          <div className="contact-form__field contact-form__field--wide">
            <label htmlFor={`${id}-files`}>Drawings</label>
            <input
              id={`${id}-files`}
              type="file"
              multiple
              accept=".pdf,.dwg,image/*"
              aria-describedby={`${id}-files-help`}
              onChange={(e) => {
                addFiles([...(e.target.files ?? [])]);
                // Lets the same file be picked again after removing it
                e.target.value = "";
              }}
            />
            <span id={`${id}-files-help`} className="contact-form__help">
              PDF, DWG or images. Up to {MAX_FILES} files, 20 MB each.
            </span>
            {files.length > 0 && (
              <ul className="contact-form__files">
                {files.map((f, i) => (
                  <li key={`${f.name}-${i}`}>
                    <span>{f.name}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${f.name}`}
                      onClick={() => {
                        setFiles(files.filter((x) => x !== f));
                        setFileError("");
                      }}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <span role="alert" className="form-error">
              {filesError}
            </span>
          </div>
        </div>
        <Honeypot />
        <div className="contact-form__submit">
          <button type="submit" className="button">
            {pending ? (files.length ? "Uploading and sending…" : "Sending…") : submitLabel}
          </button>
        </div>
      </fieldset>
      <p id={`${id}-status`} className="form-status" role="status">
        {disabled ? (
          <>
            The enquiry form isn&apos;t switched on yet. Please email <a href={`mailto:${SITE.email}`}>{SITE.email}</a> or call{" "}
            <a href={`tel:${SITE.phone.replace(/\s/g, "")}`}>{SITE.phone}</a>.
          </>
        ) : (
          state.message
        )}
      </p>
    </form>
  );
}

function FormField({ field: f, id, value, error }: { field: Field; id: string; value?: string; error?: string }) {
  const common = {
    id,
    name: f.name,
    required: f.required,
    defaultValue: value,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
  };
  let control: ReactNode;
  if (f.type === "textarea") control = <textarea {...common} maxLength={5000} />;
  else if (f.type === "select")
    control = (
      // The key makes React keep the choice when it resets the form after an error
      <select key={value} {...common}>
        <option value="">Choose…</option>
        {Object.entries(PROJECT_TYPES).map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
      </select>
    );
  else control = <input {...common} type={f.type} autoComplete={f.autoComplete} maxLength={f.maxLength} />;
  return (
    <div className={`contact-form__field${f.wide ? " contact-form__field--wide" : ""}`}>
      <label htmlFor={id}>
        {f.label}
        {f.required && <span aria-hidden="true"> *</span>}
      </label>
      {control}
      {error && (
        <span id={`${id}-error`} className="form-error">
          {error}
        </span>
      )}
    </div>
  );
}
