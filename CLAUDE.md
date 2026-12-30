# Wahkiakum County Jail Roster Monitor

Public jail roster monitor for Wahkiakum County, WA. Same EIS "Web Jail Viewer"
software as Kitsap (`recordwatch/ksco-scraper`); this repo was built from that
template, with the audit-doc fixes applied on day one.

## Standing rules (every session)
1. Always paste the full, real diff. Never a summary.
2. Never commit until the user replies "commit", with one exception (added 2026-12-30 by the user): look and feel / theme changes to just the page, with no data change. For those, commit and push on your own, paste the full diff and a brief summary in the reply, and open a draft PR. Anything that touches data, scrapers, parsers or stored files still waits for "commit".
3. Any field claiming a county value (release time, release reason, status) must be backed by a value that actually parses. Otherwise it's labeled detected or unverified.
4. Test edge cases and list them: blank, unparseable, small populations, reappearance, rebuild/error pages.
5. Flag anything uncertain instead of deciding silently.
6. After pushing any data backfill, wait for the next scrape run and confirm the backfill counts survived.
7. Check "Pending verification" below first, every session.

Hard constraints: no DELETE / DROP / TRUNCATE / UPDATE on stored data and no
schema changes unless explicitly approved; don't touch the scraper/parsers
unless that's the task; row counts identical before and after; before/after
numbers for anything that changes a published stat.

Before auditing: `git pull` so the tree matches deployed main. Cloud sessions
need `jailviewer.co.wahkiakum.wa.us` allowed; `co.wahkiakum.wa.us` is blocked
by the current network policy. Never mark a check done that couldn't run.

## Pending verification
- [x] **First real workflow run** — done 2026-10-10, run #1: green, "county says
      Total Candidates: 4; parsed 4", 4 bookings all `detailStatus: ok`, 0 warnings,
      data commit `d33cefc`.
- [x] **cron-job.org trigger** — done 2026-10-10: test returned 204 and started run #2
      (green, `runs: 2`, no duplicate records, `firstSeen` unchanged).
- [x] **Run frequency, first day** — checked 2026-10-15: 48 `data/status.json` commits
      on 2026-10-11, longest gap since launch 30 min. Re-check now and then from the
      same history (it's the run log).
- [x] **Site on an iPhone (Safari)** — checked by the user 2026-11-05: looks good
      (dates, "about N days", no "Invalid Date", font).
- [x] **First deploy** — done 2026-10-10 (run #4): `deploy` green, site loads at
      https://recordwatch.github.io/wahkiakum-county-monitor/ with `noindex, noarchive`;
      `/data/roster.json` served (trimmed, no inmate ID or court numbers);
      `/data/change_log.json`, `state.json`, `CLAUDE.md` and code files all 404.
- [x] **First real release** — checked 2026-10-27: B2600073 (last seen 2026-10-15
      13:37, released 14:07) and B2600075 (last seen 2026-10-24 20:37, released 21:07),
      both `releaseSource: detected`, one run apart, no reversals.
- [ ] **Paging**: never seen. Roster has always fit on one page and `page=2`
      returned the same rows. If the roster grows past one page the scraper
      fails loudly with "parsed X rows but county says Total Candidates: Y" —
      then work out paging by hand.
- [ ] **Bail across charges**: booking B2600036 shows $500,000 on 2 of 7 charges
      (different court cases), all Bond Group 0. Unknown whether that's $500k or $1M
      total. Stats report the highest single-charge amount per booking, never a sum.
- [ ] **Level codes**: seen A, B, F, M, U. A/B are probably felony classes, M
      misdemeanor, F and U unknown. Reported as published, not mapped. Verify meaning.
- [ ] **Released / Release Date fields**: blank on every in-custody page and list
      row seen. If either is ever filled in, the scraper warns (exit 2) and stores
      the raw value; decide then whether it's a real county release date.
- [x] **B2600081 approved release** (decided 2026-12-02): off the list since
      2026-11-24 10:37 while its detail page still said IN CUSTODY, so every run
      exited 2 and health was blind from 11/25. Verified 2026-12-03, first run after
      the merge (11:37Z, data commit `4912dcf`): green, B2600081 `released`,
      `releaseSource: detected`, `releasedAt` 2026-11-24T10:37:11-08:00; inCustody 6 =
      countyTotal 6, warnings 0; `alerted: false`; 19 rows before and after.
      Still released on 2026-12-07 (no reversal; 20 rows after one new booking).
- [x] **chargeMap.js** — decided 2026-11-05: "ATTEMPT MURDER" stays in Homicide.
      No change (Kitsap's copy is unchanged too).

## Source map (verified by hand 2026-10-09)
**Gap tolerance: low.** The list shows current inmates only. A released person's
detail page is wiped (every field blank, banner "RELEASED as of <today>"). No
release times are published; no "released last 24h" feed like Kitsap's
(user checked the sheriff's site by hand). Every release is **detected**.
→ Run every 30 minutes via cron-job.org. A missed run makes release times wrong
by the gap and can miss short stays entirely.

| Source | URL | Notes |
|---|---|---|
| List | `/Home/BookingSearchResult?LastName=%` | Blank LastName returns 0, `%` required. Prints "Total Candidates: N". Columns: Booking #, First/Last/Middle, DOB, Race, Sex, Booking Date, Release Date, Sch Rel Date. |
| Detail | `/Home/BookingSearchDetail?BookingNumber=B2600066` | No cookie needed. Banner "IN CUSTODY as of MM/DD/YY" or "RELEASED as of MM/DD/YY" (also shown for unknown booking numbers). "Charges: N" header. |
| About | `/Home/About` | EIS JMS Web Jail Viewer 19.5.0.0 |

- **Keys:** booking number (`B2600036`, per booking) and Inmate ID (`A03987`,
  per person, alphanumeric — Kitsap's digits-only regex would drop it). A new
  booking number under a known Inmate ID is a new record.
- **Times:** booking date is date-only (no time). Stays are counted from
  midnight Pacific on the booking day. `01/01/1900` = blank.
- **A listed booking with no usable booking date is skipped, not fatal**
  (added 2026-11-20, user's choice). B2600080 was posted with `01/01/1900` on
  11/11 and, while that failed every run, blocked all of Wahkiakum until the
  county fixed it on 11/17. Now `parseList()` returns it in `skipped`, the run
  logs `SKIPPED: <booking #> ...` (a log line, not a warning, since a warning
  exits 2 and the workflow counts that as a failed scrape), `status.json`
  counts it as `skippedUndated`, and the booking is recorded on the first run
  after the county fills in the date. A skipped booking still counts as
  listed, so one already tracked is left as is, never released.
- **Bail:** "Req. Bond Amt" / "Req. Cash Amt" per charge = bail *set*, not posted.
- **Roster size:** about 4 people. Real, per the user. 0 is possible on a quiet night.
- **Not stored:** DOB (identifying; age from the detail page is kept instead).
- **Terms:** none on the viewer pages fetched (search, results, detail, About).
  The county's main site was not checked (blocked here) — check by hand.
- **Court fields (GR 31):** decided 2026-11-05: court case #, warrant # and
  case # stay stored in `data/` but are **not shown on the site**. Changing that
  is a deliberate decision, not a code tidy-up.

## Guards (why each exists)
- Data files read strictly: missing → exit 1 unless `ALLOW_FRESH_START=1`;
  unreadable → always exit 1. Never silently start from empty.
- List must show "Total Candidates", the results table and expected headers,
  and parsed rows must equal the count. Otherwise exit 1, nothing written.
- **Small-roster rule** (the doc's 5-person/10% guard can never trip with 4
  people): a disappearance is only recorded as a release when that booking's
  detail page also says RELEASED. An empty roster after a non-empty one waits
  for a second empty run (override `CONFIRM_ZERO=1`). The release time is the
  first run they were missing either way.
  Exception: `APPROVED_RELEASES` in `scrape.js` lists bookings the user decided
  to release without that check (list and detail disagree for good). They're
  released as `detected` at the first-missing time; reappearance still reverses
  them. Add to it only on the user's say-so (B2600081, 2026-12-02).
- Detail fetch fails or disagrees with the list → keep the previous snapshot,
  retry next run, exit 2 (data still written, run shows red).
- Reappearance reverses the release and keeps the old one in `releaseReversals`.
- One retry on network errors and 5xx; unrecognized pages are never retried.
- Requests are sequential with a 1s gap (about 1 + 2×roster requests per run).

## Data (`data/`)
- `change_log.json` — every booking ever seen, newest booking date first.
  Fields: bookingNumber, inmateId, name parts, bookingDate (YYYY-MM-DD),
  firstSeen / lastSeenInCustodyAt / releasedAt / missingSince (ISO with offset),
  seenOnFirstRun (launch cohort), status, releaseSource, releaseReversals,
  detailStatus (ok / failed / disagrees / pending), charges[].
- `state.json` — run counter, pending empty-roster state. Not published.
- `status.json` — rewritten every run; its git history is the run log.
- `stats.json` — counts only, no names / booking numbers / inmate IDs (tested).

## Commands
- `npm test` — parser unit tests + full-scraper tests against `test/mock-server.js`
  in a temp folder. Never touches `data/`.
- `npm run dry-run` — real scraper against the live site, writing to a scratch
  copy; fails if the real `data/` changed. In a cloud session prefix with
  `NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt`.
- First real run: `ALLOW_FRESH_START=1 node scrape.js`.

## Hosting decision
Public repo + GitHub Pages, chosen 2026-10-09 ("public for now"). This means
`change_log.json` and its full git history are public, including names, and
JSON can't be noindexed on Pages. Going private later can't recall clones.

## Workflow (`.github/workflows/scrape.yml`)
- workflow_dispatch only, triggered by cron-job.org every 30 min (:07 and :37).
  No GitHub `schedule:` — it ran 11–13% of scheduled runs at Whatcom.
- Concurrency group `scrape-data`, checkout `ref: main`, `TZ: America/Los_Angeles`.
- Scraper, then `scripts/commit-data.sh` with `if: !cancelled()`, so a red run
  (exit 2) still commits its data. Nothing runs between the two.
- Push retry: rebase onto latest main, up to 3 times. Never `-X ours`; a data
  conflict fails loudly (tested). So never push data edits by hand while the
  cron is live — do backfills as an idempotent migration inside the scraper.
- Inputs: `allow_fresh_start` (first run only), `confirm_zero`.

### cron-job.org job
| Field | Value |
|---|---|
| URL | `https://api.github.com/repos/recordwatch/wahkiakum-county-monitor/actions/workflows/scrape.yml/dispatches` |
| Method | POST |
| Headers | `Authorization: Bearer <token>`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`, `Content-Type: application/json` |
| Body | `{"ref":"main"}` |
| Schedule | `7,37 * * * *`, timezone America/Los_Angeles |
| Notifications | On failure |

Token: fine-grained, Actions read/write. Each cron-job.org job has its own
token, not one shared token (corrected 2026-12-27). This repo's is **"wahkiakum
roster"**, expiry **2027-08-11** (matched by name in GitHub's token list on
2026-12-27; not yet confirmed from a run). Put it on a calendar: the trigger
stops then. To see which token a job sends, open its latest attempt's DETAILS in
cron-job.org: GitHub's reply header `github-authentication-token-expiration`
is that token's expiry date. Renaming the
workflow file breaks the URL.

## Site (`frontend/`, GitHub Pages)
- React + Vite, HashRouter, `base: './'`. Pages: In Custody, Released, History,
  Stats, About. Built from Kitsap's layout and styles.
- `<meta name="robots" content="noindex, noarchive">` is the first tag in `<head>`.
  The GA tag sits inside `<head>`, *below* it (see Analytics).
- Deployed by the `deploy` job in `scrape.yml`: runs after the data commit
  (`needs: scrape`, `if: !cancelled()`), concurrency group `pages-deploy`,
  official `upload-pages-artifact` + `deploy-pages`. A broken build fails only
  this job. Requires **Settings → Pages → Source: GitHub Actions**.
- **Lesson (2026-10-10):** Pages was first set to "Deploy from a branch", which
  served the raw repo for about 10 minutes, including the full `change_log.json`
  and `CLAUDE.md`, while `/` returned 404. The deploy job still ran green. Set the
  source to GitHub Actions *before* the first deploy, and after any Pages
  settings change confirm `/data/change_log.json` returns 404.
- The site does NOT serve `change_log.json`. `scripts/build-site-data.js` writes
  `roster.json` = everyone in custody + releases from the last 90 days, with only
  displayed fields. Inmate ID, court case #, warrant #, case #, OBTS and DOB are
  not served (court fields kept hidden, decided 2026-11-05). The full history
  is still in the public repo.
- Display rules: county dates are shown without a Date object (a date-only
  string through `new Date()` shows the previous day in Pacific — Kitsap bug).
  Durations count from the county booking date and always say "about".
  Releases show "between <last seen> and <first missing> (detected)". Stale
  in-custody records get a note on the card (`missingSince`, detail failed or
  disagrees). No invented release reasons or clearance-code labels.
- Stats page: counts only from `stats.json`, n on every card, as-of and date
  range in the header, small-jail caveat, stay caveats from the data.
- Tested: `test/site.test.js` (date helpers, DST, windowing/trimming) and a
  Playwright pass in Chromium at 1200px and 390px (no console errors, no
  horizontal overflow). **Not tested in Safari** (no WebKit in the cloud box).

## Look
- Gray look since 2026-12-30, shared with wajaildata.org: palette in `frontend/src/theme.css` (from `mason-jail-roster` `GRAY_COLORS`), Barlow Condensed headings, Lato body, Cardo italic names in a lighter card, charcoal top bar, double line kept under the header
- Light only: dark mode and its toggle were removed (user's call); page is cream `#F2EFE6`, name cards `#FBF9F4`
- Red, yellow and green are only for data, never decoration; no blue
- Dates read like the dateline at the top: `prettyDateTime`, `longDateTime` and `prettyCountyDate` in `frontend/src/format.js`. County dates are still read from their digits, never through a Date object

## Analytics
GA tag `G-LD86GBGC48` (shared property for wajaildata.org and every county
monitor, `content_group: 'wahkiakum'`) sits at the end of `<head>`. It replaced
the per-site `G-SH5B9DB6Y4` on 2026-11-07. Keep `noindex, noarchive` as the
first tag.

## Repo history (read before any git surgery)
On 2026-10-10 at 13:48 PT, `main` was re-rooted: a new first commit `37a8d46`
("Fix repository tracking and add Google Analytics gtag") replaced the history
of PRs #1–#4. Checked 2026-10-21: the code is identical to what PR #4 merged
(`1f96d35`), data continued unbroken (`firstSeen` kept, `state.runs` kept
counting). Effects:
- The `status.json` run log in git only starts at `37a8d46`; runs #1–#4 aren't in it.
- The old commits still exist on GitHub (PR pages, old branch tip `1f96d35`) but
  aren't ancestors of `main`, so old branches can't be fast-forwarded. Start new
  work from current `main` on a new branch.
- That commit also added a stray `wahkiakum-county-monitor` gitlink (a nested
  repo, no `.gitmodules`); removed 2026-10-27 and ignored.
Don't rewrite `main` again: the cron pushes to it every 30 minutes, and a
rewrite can silently drop data commits.
