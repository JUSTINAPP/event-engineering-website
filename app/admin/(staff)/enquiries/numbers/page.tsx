import { EnquiryTabs } from "@/components/admin/EnquiryTabs";
import { PageHead } from "@/components/admin/Page";
import { requireStaff } from "@/lib/admin/auth";
import { enquiryNumbers } from "@/lib/admin/enquiries";
import { money } from "@/lib/admin/enquiry";
import { PROJECT_TYPES } from "@/lib/forms/validate";

export const metadata = { title: "Enquiry numbers" };
export const instant = false;

/** "40 min", "7 hours", "3 days" */
function duration(hours: number): string {
  if (hours < 1) return `${Math.round(hours * 60)} min`;
  const [n, unit] = hours < 48 ? [Math.round(hours), "hour"] : [Math.round(hours / 24), "day"];
  return `${n} ${n === 1 ? unit : `${unit}s`}`;
}

export default async function NumbersPage() {
  const { db } = await requireStaff();
  const n = await enquiryNumbers(db);
  const closed = n.won + n.lost;
  const types = Object.entries(n.types).sort((a, b) => b[1] - a[1]);
  const most = Math.max(...types.map(([, count]) => count));
  const tile = (label: string, value: string | number, help: string) => (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
      <dd className="admin__help">{help}</dd>
    </div>
  );
  return (
    <>
      <PageHead title="Enquiries" />
      <EnquiryTabs current="numbers" />
      <dl className="admin__numbers">
        {tile("Pipeline", money(n.pipeline), `${n.quoted} quoted${n.quoted_blank ? `, ${n.quoted_blank} without an amount` : ""}`)}
        {tile("Won this month", money(n.won_this_month_value), `${n.won_this_month} ${n.won_this_month === 1 ? "job" : "jobs"}`)}
        {tile("Average job size", n.average_job === null ? "–" : money(n.average_job), "Won, with an amount")}
        {tile("New this week", n.new_this_week, "Since Monday")}
        {tile("Average response time", n.response_hours === null ? "–" : duration(n.response_hours), `Until it left New, over ${n.responses} answered`)}
        {tile("Win rate", closed ? `${Math.round((n.won / closed) * 100)}%` : "–", `${n.won} won, ${n.lost} lost`)}
      </dl>
      <section className="admin__card">
        <h2>By type</h2>
        <table className="admin__table admin__bars">
          <tbody>
            {types.map(([type, count]) => (
              <tr key={type}>
                <th scope="row">{PROJECT_TYPES[type] ?? type}</th>
                <td>{count}</td>
                <td>
                  <span style={{ width: `${(count / most) * 100}%` }} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p className="admin__help">Average job size, response time, win rate and types cover the last 12 months. Amounts don’t include GST. What’s in the bin isn’t counted.</p>
    </>
  );
}
