import Link from "next/link";
import { notFound } from "next/navigation";
import { EnquiryPanel } from "@/components/admin/EnquiryPanel";
import { EnquiryTabs } from "@/components/admin/EnquiryTabs";
import { Empty, PageHead } from "@/components/admin/Page";
import { BinButton, UnbinButton } from "@/components/admin/RecordButtons";
import { requireStaff } from "@/lib/admin/auth";
import { clientNames, getEnquiry, getTimeline, jobsForEnquiry, listEnquiries, listTemplates, staffNames } from "@/lib/admin/enquiries";
import { enquiryName, sameContact, shortDate, STAGES } from "@/lib/admin/enquiry";
import { historyPath } from "@/lib/admin/records";
import { SITE } from "@/lib/content/site";
import { ago, formatDate } from "@/lib/format";
import { DETAILS, PROJECT_TYPES } from "@/lib/forms/validate";

export const metadata = { title: "Enquiry" };
export const instant = false;

const when = (iso: string) => new Date(iso).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short", timeZone: "Australia/Sydney" });

export default async function EnquiryPage({ params }: PageProps<"/admin/enquiries/[id]">) {
  const { db, id: me } = await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [full, people, clients, all, templates, similar] = await Promise.all([
    getEnquiry(db, id),
    staffNames(db),
    clientNames(db),
    listEnquiries(db),
    listTemplates(db),
    jobsForEnquiry(db, id),
  ]);
  if (!full) notFound();
  const { message, fields, files, staff_files, deleted_at, job, ...enquiry } = full;
  const name = enquiryName(enquiry);
  // The longest wait first
  const waiting = all.filter((e) => e.stage === "new" && e.id !== id).reverse();
  const next = waiting[0] && (
    <Link href={`/admin/enquiries/${waiting[0].id}/`}>
      Next new enquiry: {enquiryName(waiting[0])} ({waiting.length} left)
    </Link>
  );
  if (deleted_at) {
    return (
      <>
        <PageHead record title={name} />
        <EnquiryTabs />
        <Empty title="This enquiry is in the bin">
          <p>Restore it to see or change it.</p>
          <UnbinButton table="form_submissions" id={id} />
          {next}
        </Empty>
      </>
    );
  }
  const timeline = await getTimeline(db, id, people);
  const matches = all.flatMap((other) => {
    const same = other.id === id ? [] : sameContact(enquiry, other);
    return same.length ? [{ other, same }] : [];
  });
  // The client of their other enquiries, or one with the same name as their company
  const suggestion =
    matches.find((m) => m.other.client)?.other.client ?? clients.find((c) => c.toLowerCase() === enquiry.company?.trim().toLowerCase()) ?? null;
  return (
    <>
      <PageHead record title={name} help={next} />
      <EnquiryTabs />
      <EnquiryPanel
        key={id}
        saved={enquiry}
        people={people}
        clients={clients}
        suggestion={suggestion}
        job={job && !job.deleted_at ? job : null}
        files={{ files, staff_files }}
        templates={templates}
        similar={similar}
        me={people.find((p) => p.user_id === me)?.name ?? ""}
        site={SITE.url.replace(/\/$/, "")}
        now={new Date().getTime()}
        message={message}
      >
        <dl className="admin__card admin__fields">
          <div>
            <dt>Sent</dt>
            <dd>{when(enquiry.created_at)}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>
              <a href={`mailto:${enquiry.email}`}>{enquiry.email}</a>
            </dd>
          </div>
          {Object.entries(DETAILS).map(([key, label]) => {
            const value = fields[key];
            if (!value) return null;
            return (
              <div key={key}>
                <dt>{label}</dt>
                <dd>
                  {key === "phone" ? (
                    <a href={`tel:${value.replace(/\s/g, "")}`}>{value}</a>
                  ) : key === "project_type" ? (
                    (PROJECT_TYPES[value] ?? value)
                  ) : key.endsWith("_date") ? (
                    formatDate(value)
                  ) : (
                    value
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
        {matches.length > 0 && (
          <section className="admin__same">
            <h2>Same contact?</h2>
            <ul>
              {matches.map(({ other, same }) => (
                <li key={other.id}>
                  <Link href={`/admin/enquiries/${other.id}/`}>{enquiryName(other)}</Link> · {STAGES[other.stage]} · {shortDate(other.created_at)} · same{" "}
                  {new Intl.ListFormat("en-AU").format(same)}
                </li>
              ))}
            </ul>
          </section>
        )}
      </EnquiryPanel>
      <h2>Timeline</h2>
      <ul className="admin__rows">
        {timeline.map((t) => (
          <li key={t.key}>
            <div>
              {t.text}
              {t.note && <p className="admin__message">{t.note.body}</p>}
              <p className="admin__help">
                <time dateTime={t.at} title={when(t.at)}>
                  {ago(t.at)}
                </time>
              </p>
            </div>
            {t.note && <BinButton table="enquiry_notes" id={String(t.note.id)} name={t.note.body.slice(0, 40)} />}
          </li>
        ))}
      </ul>
      <Link href={historyPath("form_submissions", id)}>Put back an earlier version</Link>
    </>
  );
}
