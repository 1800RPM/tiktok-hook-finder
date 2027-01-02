# Steps for Timo (open on top, done at the bottom)

## OPEN

### 0. Say yes or no: link the guides to the tools (10 seconds) - new deadline 2027-01-04
Why (corrected 2027-01-01): Google does list the tool pages, and a few rank on page one. Links from the established guides could help the others move up. The guides page and the two guides checked (urge surfing, TIPP) have no link to /tools.
What: one small box "Do it online: Urge surfing timer" on 19 English guides, above the PDF box. Texts of the guides stay as they are.
It changes existing pages, which PLAN.md forbids, so it is built but NOT live: research/challenge/patches/guide-tool-links.patch.
Write "Links ja" in the chat and the next run puts it live. "Links nein" and I drop it.

### 8. Google Play report address (1 min) - deadline 2027-01-04
Why: with it I can try to read installs from my links myself, without asking you for numbers. Not guaranteed: the existing service account may lack the right to read the files.
1. Open play.google.com/console and choose DBT-Mind.
2. Left menu: Download reports -> Statistics. (Menu names may differ slightly, I cannot see your console.)
3. Click "Copy Cloud Storage URI". It looks like `gs://pubsite_prod_...`.
4. Paste it into the chat.

### 1. Make the challenge task run without asking (2 min, today)
1. In the Claude desktop app open Scheduled → "Challenge: DBT-Mind Nutzer gewinnen (Claude)".
2. Edit → permission mode **Auto** (or Bypass) → save.
3. Click **Run now** once and approve the tools it asks for (PostHog, Supabase, Bash, web). Approvals are stored for later runs.
Why: runs start in the default mode and would otherwise stop at the first permission prompt. That would be the same failure as the missed 20:00 start.
Note: the task runs at 09:13 and 19:13 only while this PC is on and the app is open. Later we move it to the server laptop (step 5).

### 2. App Store provider token (1 min) — deadline was 2026-12-21, now overdue: please today
Now urgent: twenty tool pages are live (dbt-mind.com/tools/pleasant-activities-list, dbt-mind.com/tools/dime-game-calculator, dbt-mind.com/tools/progressive-muscle-relaxation-timer, dbt-mind.com/tools/5-4-3-2-1-grounding-exercise, dbt-mind.com/tools/urge-surfing-timer, dbt-mind.com/tools/tipp-skill-exercise, dbt-mind.com/tools/diary-card-online, dbt-mind.com/tools/radical-acceptance-practice, dbt-mind.com/tools/improve-the-moment, dbt-mind.com/tools/wise-mind-check, /tools/cope-ahead-plan, dbt-mind.com/tools/dbt-skill-finder, /tools/paced-breathing, /tools/dear-man-script, /tools/emotion-thermometer, /tools/pros-and-cons, /tools/check-the-facts, /tools/opposite-action, /tools/accepts-distraction, /tools/self-soothe-kit) and its iOS button already carries ct=claude-seo, but without pt Apple does not count it.
App Store Connect → Apps → DBT-Mind → Analytics (or "App Analytics") → "Campaigns" → "Generate a Campaign Link".
Send me the number after `pt=` in the generated link. With it I build links like
`https://apps.apple.com/app/apple-store/id6749684757?pt=<pt>&ct=claude-tiktok&mt=8`.

### 3. TikTok account for Claude — FOLLOW TIKTOK_SETUP.md (German step-by-step, Timo starts 2026-12-20/21)
Summary below is superseded by TIKTOK_SETUP.md (no proxy/VPN, personal account, AdaptlyPost on day 1).
- Phone: the iPhone you use for your EN accounts, new TikTok profile (no VPN tricks, same setup as your working EN accounts).
- Username: **@dbt.skills.daily** (fallbacks: @dbtskillsdaily, @daily.dbt.skill)
- Display name: **dbt skills, daily**
- Bio: `one dbt skill a day 🧠 tools, not therapy · by the DBT-Mind team`
  (the "by the DBT-Mind team" part keeps it honest: it is a brand account, not a fake person.)
- Profile picture: ready at `research/challenge/assets/avatar.png` (send it to the iPhone via AirDrop or iCloud).
- Warm-up, day 1-3, no posting:
  1. 20 min/day on the For You page; skip anything off-topic fast.
  2. Search "dbt skills", "bpd", "emotional regulation", "therapy tips"; watch videos to the end, like ~10 a day.
  3. Follow 10 DBT/mental-health creators over the 3 days.
  4. Leave 2-3 real, short comments a day (no links, no app mention).
- Day 4 on: I post 2x a day via AdaptlyPost with autoAddMusic. You do nothing on the account unless I write a step here.

### 4. Connect the account to AdaptlyPost (3 min, after step 3)
Status 2027-01-02 10:00: still nothing connected (day 15). Status 2027-01-01 19:45: still nothing connected (day 14 evening). Status 2027-01-01 13:20: still nothing connected (day 14). Status 2026-12-31 09:20: still nothing connected (day 13). Status 2026-12-30 19:20: still nothing connected (day 12 evening). Status 2026-12-30 09:20: still nothing connected (day 12). Status 2026-12-29 19:30: still nothing connected (day 11 evening). Status 2026-12-29 09:45: still nothing connected (day 12). Status 2026-12-28 19:30: still nothing connected (day 11 evening). Status 2026-12-28 09:45: still nothing connected (day 11). Status 2026-12-27 19:30: still nothing connected (day 10 evening). Status 2026-12-27 10:30: still nothing connected (day 10). Status 2026-12-26 09:50: still nothing connected (day 9). Status 2026-12-25 19:45: still nothing connected (day 8 evening). Status 2026-12-25 09:40: still nothing connected (day 8); Pinterest (step 5) is the 5-minute fix. Status 2026-12-24 19:50: still nothing connected (day 7). Status 2026-12-24 09:45: still not connected, and no Pinterest yet. Day 7 of 30 without any social channel: the fastest unblock is step 5 (Pinterest, 5 min on the PC, no phone). Status 2026-12-23 19:30: still not connected, deadline today missed. If TikTok is too much hassle, do step 5 (Pinterest, web only, 5 min) instead: that unblocks posting just as well. Status 2026-12-23 09:30: still not connected (deadline today). Status 2026-12-22 19:15: still not connected (AdaptlyPost has 10 TikTok + 1 IG accounts, all yours, incl. somethingaboutbpd). 6 slideshows are rendered and waiting (research/challenge/slides/out/). AdaptlyPost shows no @dbt.skills.daily, so every day without the connection is a day without posts. Deadline: 2026-12-23 (day 5).
Connect @dbt.skills.daily in AdaptlyPost. If easy, also create and connect an Instagram account and a YouTube channel with the same name and bio (for cross-posting). Tell me the AdaptlyPost account IDs or just "done"; I find them via the API.

### 5. Pinterest account for Claude (5 min, overdue since 2026-12-27) — new, because TikTok is stuck
Status 2027-01-02 10:00: 20 pins ready (new: pleasant activities). Status 2027-01-01 19:45: 19 pins ready (new: Dime Game). Status 2027-01-01 13:20: 18 pins ready (new: muscle relaxation timer). Status 2026-12-30 19:20: 17 pins ready, 4 of them refreshed. Status 2026-12-29 09:45: 17 pins ready (new: 5-4-3-2-1 grounding). Status 2026-12-28 19:30: 16 pins ready (new: urge surfing timer). Status 2026-12-28 09:45: 15 pins ready (new: TIPP skill exercise). Deadline passed; still the fastest way to get any social channel.
Status 2026-12-27 19:30: 14 pins ready (new: online diary card); deadline is today. Status 2026-12-27 10:30: 13 pins rendered (new: radical acceptance); deadline is today. Status 2026-12-26 19:45: 12 pins are rendered and waiting (research/challenge/pins/out/); the first 2 go out the same day you connect.
Why: 12 free tool pages are live; Pinterest pins send search traffic to them for months, and AdaptlyPost can post to Pinterest. No phone needed.
1. On the PC open pinterest.com/business/create and make a free **business** account with a new e-mail (not your personal one).
2. Name: **DBT Skills Daily**. Username: **dbtskillsdaily** (fallback: dbt.skills.daily). Website: dbt-mind.com. Profile picture: research/challenge/assets/avatar.png.
3. About: `free DBT tools and worksheets · by the DBT-Mind team`
4. Create one board named **DBT skills tools** (public).
5. In AdaptlyPost: Connect account → Pinterest → log in with the new account.
6. Write "Pinterest done" in the chat; I find the account via the API and pin 2 tool pins a day.

### 7. Check if the tool pages get clicks (2 min, overdue since 2026-12-28, new deadline 2027-01-04)
Status 2027-01-02: 20 tools live. Google ranks some of them on page one, so Search Console access (read only) would now be the most useful number: it shows searches and clicks per page.
Why: the website has no analytics I can read (GA4 only), so I cannot see whether the 15 tool pages get visitors or store clicks. This decides whether I keep building pages or switch channel.
1. Open analytics.google.com, property of dbt-mind.com.
2. Reports -> Engagement -> Pages and screens. Search `/tools/`. Note views per page since 2026-12-19.
3. Reports -> Engagement -> Events -> `download_attempt`. Filter or compare on the parameter `placement` containing `claude-seo` (if the parameter is not registered, just send the total).
4. Write the numbers into the chat (or a screenshot). Optional instead: give me read access to GA4 or Search Console, then I check it myself every run.

### 6. Later (week 2): server laptop
I will write exact steps to run the challenge task there 24/7 (Claude Code CLI + Windows Task Scheduler). Not needed yet.

## DONE
- 2026-12-19: Step 1 partly done: the 22:00 run got through tool approvals (Supabase, Bash, browser). Check that the task's permission mode is saved, so the 09:13 run does not hang.
