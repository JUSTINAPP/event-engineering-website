import Link from "next/link";
import { BinButton } from "@/components/admin/RecordButtons";
import { requireStaff } from "@/lib/admin/auth";
import { lastEdits } from "@/lib/admin/edits";
import { lastEdited } from "@/lib/admin/last-edited";
import { historyPath } from "@/lib/admin/records";
import { DETAILS, PROJECT_TYPES } from "@/lib/forms/validate";

export const metadata = { title: "Enquiries" };
export const instant = false;

type Submission = {
  id: string;
  form: "contact" | "newsletter";
  name: string | null;
  email: string;
  message: string | null;
  fields: Record<string, string>;
  files: string[];
  created_at: string;
};

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short", timeZone: "Australia/Sydney" });

export default async function EnquiriesPage() {
  const { db } = await requireStaff();
  const { data, error } = await db
    .from("form_submissions")
    .select("id, form, name, email, message, fields, files, created_at")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`form_submissions: ${error.message}`);
  const submissions = data as Submission[];
  const edits = await lastEdits(db, "form_submissions", submissions.map((s) => s.id));
  return (
    <>
      <h1>Enquiries</h1>
      {!submissions.length && <p>No enquiries yet.</p>}
      <ul className="admin__rows">
        {submissions.map((s) => (
          <li key={s.id}>
            <h2>{s.name || s.email}</h2>
            <p className="admin__help">
              {when(s.created_at)}
              {s.form === "newsletter" && " · Newsletter sign-up"} · {lastEdited(edits.get(s.id), true)}
            </p>
            <dl className="admin__fields">
              <dt>Email</dt>
              <dd>
                <a href={`mailto:${s.email}`}>{s.email}</a>
              </dd>
              {Object.entries(DETAILS).map(([key, label]) => {
                const value = s.fields[key];
                if (!value) return null;
                return (
                  <div key={key}>
                    <dt>{label}</dt>
                    <dd>{key === "project_type" ? (PROJECT_TYPES[value] ?? value) : value}</dd>
                  </div>
                );
              })}
            </dl>
            {s.message && <p className="admin__message">{s.message}</p>}
            {s.files.length > 0 && (
              <ul>
                {s.files.map((f, n) => (
                  <li key={f}>
                    <a href={`/admin/enquiries/${s.id}/files/${n}/`} target="_blank">
                      {f.split("/").pop()}
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <div className="admin__save">
              <Link href={historyPath("form_submissions", s.id)}>History</Link>
              <BinButton table="form_submissions" id={s.id} name={s.name || s.email} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
