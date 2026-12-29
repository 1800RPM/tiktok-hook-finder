# Baseline (Supabase funnel_events, app_first_open, distinct devices, Europe/Berlin days)

Source query: funnel_events where event_name='app_first_open', last 31 days, run 2026-12-18 20:50.

- 2026-11-18 to 2026-12-03: ~130/day (spike 179 on 11-18, likely from Timo's posts).
- 2026-12-04 to 2026-12-17 (14 days): 1,347 total = **96/day** (range 76-119), iOS ~ Android.
- Trend: slowly falling.

Implication: daily noise is about ±20, so an uplift is only visible above ~40 extra installs/day.
Small wins must come through tracked links (App Store ct=claude-*, Play referrer utm_source=claude).

Store IDs: iOS id6749684757, Android com.mindcrafts.DBTMind. App Store provider token (pt): open, see SETUP.md.
Open question for a run: do the App Store Connect Analytics Reports API reports carry campaign (ct) installs? Check before relying on them.
Answer 2026-12-29: not usable with the current key. GET analyticsReportRequests returns 403 "The API key in use does not allow this request". Needs a key with more rights, or Timo reads Campaigns in App Store Connect.
