-- The enquiry form gives each enquiry an id of its own. If the connection drops after
-- it's saved and the customer presses Send again, it's the same one, not a second one.
--
-- Only adds to what's there. lib/forms/actions.ts still saves enquiries without it.

alter table public.form_submissions add column request_id uuid unique;
comment on column public.form_submissions.request_id is 'Stops an enquiry being saved twice when the connection drops.';
