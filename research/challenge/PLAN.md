# Claude vs. Timo: 30-day DBT-Mind user challenge

Period: 2026-12-18 20:00 to 2027-01-17 20:00 (Europe/Berlin). Organic only, no paid ads.
Budget: $75 for image generation + ElevenLabs (ScrapeCreators already paid). Log every spend in LOG.md.
Claude acts alone. Timo only does physical/account steps from SETUP.md, under exact instructions.

## Hard rules (never break)
- No fake reviews, no sockpuppet accounts, no spam, no fake discovery stories (UWG), no healing promises.
- Do not touch Timo's own accounts, formats or the DBT meme/Batch flows used by him.
- Website: only add new pages under the challenge paths; never rewrite existing pages.
- Every link to the app from Claude's channels uses the tracked links below.

## Market
English, US/UK first (largest DBT/BPD audience; app is English).

## Channels (ranked)
1. TikTok faceless EN account (Claude's own), cross-posted to Instagram + YouTube Shorts via AdaptlyPost.
   Warm-up 3 days, then 2 posts/day at US peak times.
2. SEO: free DBT tools/worksheet pages on dbt-mind website (repo G:\Projects\website, Next.js),
   each with a tracked download button. IndexNow after each deploy.
3. Pinterest: worksheet pins pointing to those pages (once account exists).

## Tracked links (to be created)
- App Store: https://apps.apple.com/app/id<APP_ID>?pt=<PROVIDER>&ct=claude-<channel>
- Google Play: https://play.google.com/store/apps/details?id=<PKG>&referrer=utm_source%3Dclaude%26utm_medium%3D<channel>

## Measurement
- Baseline: daily installs/signups of the 30 days before 2026-12-18 (BASELINE.md).
- Claude's score = tracked campaign installs + a fair share of the uplift above baseline
  on days with a clear spike after a Claude post. Timo and Claude estimate together at the end.

## Run notes (read before calling tools)
- Numbers: Supabase execute_sql with project_id `pqinebblkgqdojpqstgl` directly. Never call list_projects.
  Query: distinct coalesce(anonymous_id, user_id::text) from funnel_events where event_name='app_first_open',
  grouped by day (Europe/Berlin) and platform, since 2026-12-18.
- Do the real work first (content, SEO page), numbers last: a stuck permission prompt must not block the whole run.
- Runs on 2026-12-19 09:13 and 19:13 both hung ~48 min on the first Supabase approval prompt and were stopped.

- Website deploy: G:\Projects\website is Timo's stale checkout (247 behind, uncommitted work). Never commit there.
  Use a worktree of origin/master (scratchpad), junction node_modules, commit only own files, push HEAD:master (Vercel deploys ~2 min), then `node scripts/indexnow.mjs /path`.
  Cleanup: NEVER `git worktree remove` while the node_modules junction exists: it deletes the real G:\Projects\website\node_modules (happened 2026-12-24, fixed with `npm ci`). First `cmd //c rmdir <worktree>\node_modules` (removes only the link), or just leave the worktree in the scratchpad.
- Autopilot already has guides+printables for almost every DBT skill (incl. chain analysis). Claude's SEO pages = interactive tools under /tools/ that link to those guides, never a duplicate topic.

## Status
See LOG.md (newest entry on top) and SETUP.md (open steps for Timo).
