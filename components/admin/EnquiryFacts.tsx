import { eventIn, isOpen, money, shortDate, sydneyDate, waiting, type Enquiry } from "@/lib/admin/enquiry";

/** What matters about an enquiry right now: how long it's waited, its follow-up, its event and its quote. */
export function EnquiryFacts({ enquiry: e, now }: { enquiry: Enquiry; now: number }) {
  const today = sydneyDate(new Date(now));
  const wait = waiting(e, now);
  const event = isOpen(e) || e.stage === "won" ? eventIn(e, today) : null;
  const follow = e.follow_up_on;
  return (
    <ul className="admin__facts">
      {wait && <li data-flag={wait.late ? "amber" : undefined}>{wait.text}</li>}
      {follow && <li data-flag={follow < today ? "red" : undefined}>{follow === today ? "Follow up today" : `${follow < today ? "Overdue:" : "Follow up"} ${shortDate(follow)}`}</li>}
      {event && <li data-flag={event.soon ? "red" : undefined}>{event.text}</li>}
      {e.quote_value !== null && <li>{money(e.quote_value)}</li>}
      {e.lost_reason && <li>{e.lost_reason}</li>}
    </ul>
  );
}
