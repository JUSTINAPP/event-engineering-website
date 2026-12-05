# Stage 2: Project Finder

*Written 2026-12-06 by Claude Code, before building (Backlog C). Items marked **ASSUMPTION** are sensible defaults that Cooper hasn't decided yet. Each one is repeated in the PR so he can change it at review.*

## Who it's for and why

Jeremy talks to prospective clients, often on his phone and away from a desk. When someone asks "have you done anything like this?", he needs to:
1. find the right past jobs in a few seconds, in plain words ("suspended sculpture over water", "Vivid", "grandstand")
2. pick the best 2–3
3. send the client one tidy link that shows those jobs with a short note from him
4. later, see whether the client opened it

## What it is

| Part | Address | Who can use it |
| --- | --- | --- |
| **Finder:** search, pick, note, share, and the list of what was sent | `/finder/` | Signed-in staff only |
| **Share page:** the note and the chosen jobs | `/share/<code>/` | Anyone with the link |

## Requirements

### Finder (`/finder/`)

1. **Staff only.** Signed-out visitors are sent to the sign-in page. After signing in, they come back to `/finder/`, not `/admin/`.
   - **ASSUMPTION:** this uses a short-lived cookie set when the sign-in page is opened from `/finder/`, so no Supabase redirect settings change.
2. **Phone first.** It fits a 375 px wide screen with no sideways scrolling, every button is at least 44 px tall, and it works one-handed. On a computer it's a single centred column.
   - **ASSUMPTION:** `/finder/` is its own simple app, with no `/admin` menu, so it feels like an app on the home screen. A link goes to `/admin`.
3. **Plain-word search** runs the same database search as `/admin` (`search_jobs()`). Results show the photo, title, year, and where the description mentions the words. A search runs as you type, after a short pause, and Enter runs it at once.
4. **Picking jobs:** tap a result to add it to the selection, and tap again to remove it. Up to **3** jobs.
   - **ASSUMPTION:** 1 job is allowed, though 2–3 is the aim. A single strong match is still worth sending.
5. **Only jobs on the public website can be shared.** Others show "Not on the website" and can't be picked.
   - **ASSUMPTION:** jobs kept off the website may be confidential. Locally, 98 of 99 jobs are on the website.
6. **Note:** an optional message shown at the top of the share page, up to 1,000 characters.
7. **Who it's for:** an optional private label, such as "Sarah, Carriageworks", up to 80 characters. Only staff see it, so Jeremy can tell his links apart.
8. **Make link** creates the share and shows its address with:
   - **Share**, which uses the phone's share sheet (`navigator.share`), so Jeremy picks Messages, WhatsApp or email himself
   - **Copy**, which copies the address
   - The system never sends anything itself (as with CRM replies).
9. **Retry-safe:** each share carries a request ID. Tapping "Make link" twice, or a retry on a bad connection, makes one share, not two.
10. **Sent links:** the finder lists shares, newest first. Each shows the label, when it was made, the job titles, and **opens**: how many times, and the first and last time.
    - Each can be copied or shared again.
    - Each can be **withdrawn**: it goes to the bin and the link stops working. It can be restored for 30 days, then it's deleted for good (the existing bin and purge).
11. **History and undo:** shares are recorded like other staff records (`protect_table()`, `lib/admin/records.ts`), so making or withdrawing one shows in History and can be undone.

### Share page (`/share/<code>/`)

12. **Unguessable address:** the code is 32 random characters (a UUID's 122 random bits). Codes are never listed anywhere public.
13. **Clean and branded:** Event Engineering's logo, Jeremy's note, then each job as a card: photo, title, the website's short description (excerpt), and "See the full project" linking to the job's public page. It ends with the phone number, email and a link to the contact page. There is no site menu.
    - **ASSUMPTION:** "clean" means no site navigation. The rest of the website is one link away.
14. **Only public information:** each job shows only what its public page already shows (title, photo, excerpt, page address). Never the client, location, private notes, values or enquiry details.
    - A job that's later taken off the website, or binned, disappears from the page.
    - If none are left, the page says the projects are no longer available.
15. **Withdrawn, binned or unknown codes** get the normal "page not found" (HTTP 404).
16. **Not in search engines:** `noindex, nofollow`. Not in the sitemap. The address isn't sent to other sites (the existing Referrer-Policy).
17. **Open tracking:**
    - An "open" is counted when the page has loaded in a browser that runs JavaScript, so link previews in Messages, WhatsApp and Slack aren't counted.
    - A signed-in staff member viewing the page isn't counted.
    - For each open, only the time is stored: no IP address, browser details or cookies.
    - **ASSUMPTION:** this is enough to say "opened, and when", without tracking people.
18. **Links don't expire.**
    - **ASSUMPTION:** Jeremy withdraws a link when he wants it to stop working.

### Add to Home Screen

19. `/finder/` has a web app manifest:
    - name "Project Finder", short name "Finder"
    - starts at `/finder/`, scoped to `/finder/`, opens standalone (no browser bars)
    - brand colours, and 192 px and 512 px icons, plus an Apple touch icon
    - **ASSUMPTION:** the icons are generated: "EE" on the brand blue. There's no square logo file in the repository.
20. On iPhone (Safari → Share → Add to Home Screen) and Android (Chrome → Install app), it opens full screen and starts on the finder.
21. **Known limit (iPhone), for Cooper to decide:**
    - An app added to the home screen on iPhone keeps its own sign-in, separate from Safari.
    - The emailed sign-in link opens in Safari, so it signs in Safari, not the home-screen app.
    - **Option, needing a Supabase email-template change (Cooper's approval):** put a 6-digit code in the sign-in email that can be typed into the app.
    - **Until then,** use Finder in Safari on iPhone. Physical installation and standalone sign-in on iPhone and Android require device verification; the automated tests exercise Chromium phone emulation and manifest/icon responses.

### Data (one additive migration)

22. `shares`: request ID, code, label, note, job IDs (1 to 3), who made it, when, and `deleted_at` (bin).
    - Staff only, through row-level security, plus `protect_table()` for history, bin and undo.
23. `share_opens`: share and time.
    - Staff can read it. Nobody writes to it directly.
    - Removed with its share when the share is deleted for good.
24. **Database functions**, so a future phone app can reuse them:
    - `create_share(request_id, label, note, job_ids)` runs as the signed-in staff member. It checks the jobs are public and returns the code. A retry with the same request ID returns the same code.
    - `share_page(code)` is callable by anyone. It returns only the note and the public fields of public jobs, for a live share, and nothing otherwise.
    - `record_share_open(code)` is callable by anyone. It adds an open for a live share.

## Acceptance criteria

Each one is checked by a test (unit tests with PGlite, or browser tests on the local database) or by a screenshot in the PR.

| # | Criterion | Checked by |
| --- | --- | --- |
| AC1 | A signed-out visitor to `/finder/` lands on sign-in, and after signing in is back at `/finder/`. | Browser test |
| AC2 | Searching "sculpture" on the finder lists matching jobs with photos, the same jobs `/admin` search finds. | Browser test |
| AC3 | A 4th job can't be picked. A job that's not on the website can't be picked. | Browser test, plus the database refuses 0 or 4 jobs, or a hidden job |
| AC4 | "Make link" twice with the same request ID gives one share. | Unit test |
| AC5 | The share page shows the note and the chosen jobs' title, photo, excerpt and link, and nothing private (client, location, values). | Unit test on `share_page()`, plus a browser test |
| AC6 | A withdrawn or made-up code returns 404. Restoring a withdrawn share brings the page back. | Unit and browser tests |
| AC7 | A job taken off the website disappears from existing share pages. | Unit test |
| AC8 | Opening the share page in a browser adds one open. Fetching it without JavaScript (like a link preview) adds none. A signed-in staff view adds none. | Browser test |
| AC9 | The finder shows the open count and the last opened time for each share. | Browser test |
| AC10 | Visitors (`anon`) can't read `shares` or `share_opens`, or create a share. Signed-in non-staff can't either. | Unit test |
| AC11 | The share page sends `noindex` and isn't in the sitemap. | Unit and browser tests |
| AC12 | `/finder/` links a manifest with standalone display, start URL `/finder/`, and 192 px and 512 px icons that load. | Browser test |
| AC13 | On a 375 px phone, the finder and share page have no sideways scrolling and pass the accessibility checks (axe). | Browser test, plus phone screenshots in the PR |
| AC14 | Withdrawing a share puts it in the bin and in History, and Undo restores it. | Unit test |

## Not in this stage

- Sending from the system (email, SMS).
- Editing a share after it's sent: withdraw it and make a new one.
- Per-client analytics beyond opens.
- Public listing or search of shares.
