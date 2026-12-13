# Installs per 1k views: how the Studio can learn what drives installs and trials

Written 2026-12-12. Research and design only; nothing is built yet. No paid API calls were made.

## Verdict

1. Ask one follow-up question in onboarding: "Which account?", shown only to people who pick "tiktok" (cheap, works on both stores, covers about 90% of the signal).
2. Give each account its own link in bio with a store campaign tag, and count clicks without cookies. This is a hard but small "floor" number to check the survey against.
3. Each day the Studio pulls per-account counts from PostHog (onboarded, trial started), then splits them across that account's posts in proportion to the views each post gained that day. That gives installs and trials per 1k views per format and per account.
4. Skip promo codes on slides, TikTok's Events SDK and an MMP for now. They break the "posts stand alone" rule, add privacy risk, or cost money for little gain at this volume.

## 1. Attribution options, rated for a solo founder

**"Which account?" survey in onboarding.** Realistic: yes, best value. "tiktok" is already the biggest answer (847), so the follow-up has volume from day one. RevenueCat and Airbridge warn that "how did you hear" answers depend on memory, lean toward familiar channels, and change with placement and wording. Fix: show the two profile pictures and handles (Tess's face is easy to recognise; Faceless needs its avatar), plus "another video / not sure". Asking "which video" is not worth it: people can't name a slideshow, and free text costs effort to clean up.

**Distinct link in bio per account.** Realistic: yes, as a check. A personal account needs about 1,000 followers for a clickable bio link; a registered business account gets one without that. A business account loses the commercial music library, and the sound workflow depends on trending sounds, so stay personal until 1k. Use your own redirect, e.g. `dbt-mind.app/t` and `/f`. The server adds 1 to a counter per account per day (no cookie, no stored IP), then sends iOS to `apps.apple.com/...?pt=PROVIDER&ct=tiktok_tess` and Android to `play.google.com/...&referrer=utm_source%3Dtiktok%26utm_campaign%3Dtess`. Volume will be small because profile visits are rare, but these are exact clicks.

**App Store campaign links (pt/ct) and custom product pages.** Realistic: as a free extra. App Analytics shows downloads per `ct` after 24 h, only once a value reaches 5, aggregated, with no per-user join. Custom product pages could show Tess's look in the screenshots, but each needs App Review and a store asset set. Not worth it until the bio link shows real volume.

**Play Install Referrer.** Realistic: yes, small code. A React Native wrapper reads `utm_campaign` once on first launch (available for 90 days) and sets it as a PostHog person property. Android only.

**Promo code or code word on slides.** No for now. It adds a call to action to every slide, against the native "stands alone" voice. It only catches people who type it. It also creates RevenueCat offer codes per account to manage. Revisit as a one-week test if the survey and link numbers disagree badly.

**Daily install spikes vs post times.** Realistic: as the allocation model, not as proof. With 4 posts a day and a background of TikTok installs from older posts and other creators, single spikes are noise. Only a post that goes viral (>50k views) gives a visible spike. Useful to check the lag: most installs should come on the posting day and the next day.

**TikTok business analytics.** It shows website clicks, profile views and traffic sources, but nothing about installs. Its per-post data comes in the same as Monid/ScrapeCreators. Nothing to gain beyond the bio-link counter.

**TikTok Events SDK, or an MMP (AppsFlyer, Branch, Adjust).** Built for paid ads (self-attributing networks, 7-day windows). It sends health-app usage events to an ad platform; see the privacy notes. Not needed for organic posting.

### Privacy (EU/DE + US), short

- The survey answer is self-reported first-party data, so it needs no ATT and no device access. Under the GDPR it still sits next to mental-health app use. Store it only under the existing PostHog analytics consent, mention it in the privacy policy, and send only daily counts to the Studio, with no user IDs.
- Play Install Referrer reads information from the device. Under §25 TDDDG (Germany) that needs consent unless it is strictly necessary, so read it only after analytics consent. App Store `ct` data is Apple's own aggregate, so there is nothing to do.
- Redirect counter: no cookie and no IP log means no consent banner is needed.
- US: the FTC's BetterHelp and GoodRx cases, and Washington's My Health My Data Act, target sharing health-app data with ad platforms. Never send install or trial events to TikTok, Meta or Google ad SDKs. This alone rules out the TikTok Events SDK.

## 2. Minimal design

**App (DBT-Mind, React Native), estimated at about 1-2 h:**
- In onboarding, after source = `tiktok`, add one screen "Which account did you see?" with options `tess` | `faceless` | `other` | `not_sure`, showing profile pictures and handles. Set the PostHog person property `tiktok_account` and include it in the `onboarding_completed` event.
- On Android, after consent, read the install referrer once and set `install_campaign` if it is present.
- Trials: the RevenueCat → PostHog integration already sends `trial_started` (check this). Join on the person property; nothing new is needed in the app.

**Studio, per post (extend the loop entry from `runResults`, studio_system.ts:754):**
- Existing fields: `itemId, url, postedAt, format, hook, goal, relative`.
- Add `account` (the Studio account id), `formatKey` (stable slug, e.g. `unhinged_math`, `clone:<originalFormat>`), and `views[]` = daily snapshots `{date, plays}` for the first 14 days (Monid is free, and `runResults` already runs about every 20 h).
- Add `daily/<date>.json` with `{account: {onboarded, trials, notSure, bioClicks}}` from the daily PostHog pull.

**Daily join (one job after `runResults`):**
1. Ask PostHog (HogQL) for the count of `onboarding_completed` where source = tiktok, grouped by day and `tiktok_account`. Run the same query for `trial_started` joined on person. Get the last 14 days each run, because late answers and trials arrive later.
2. Baseline: TikTok installs from before the Studio, or days with zero posts → `base` per day (old posts and other creators). Use `excess = max(0, installs − base)`; record the baseline, don't hide it.
3. For each account and day d, split excess installs across that account's posts using view gains: weight = Δviews on d + 0.5·Δviews on d−1 + 0.2·Δviews on d−2. Spread `not_sure` and `other` over all posts by views, but report them separately so they can't inflate one format.
4. Per format and per account: `installs_per_1k = 1000 · Σ allocated installs / Σ views`, and the same for trials. Show it as a median with a 80% interval from a gamma-Poisson posterior (prior = the pooled rate across all formats, weighted like 5 installs). This shrinks thin formats toward the average instead of crowning a lucky one.
5. Studio UI: a "Funnel" line per format: views, est. installs, est. trials, installs/1k, plus a "low data" badge until the thresholds below are met. Bio-link clicks per account shown next to it as the hard floor.

Caveat: the format split only works inside an account. If each account posts a single format, account and format can't be told apart. Make sure each account rotates formats.

## 3. How much data before it means anything

Rough guess for planning (to be replaced by real numbers in week 1): 4 posts a day, about 2k median views each, so about 8k views a day. At about 0.5 TikTok installs per 1k views that's 4 a day, of which maybe 60% name an account, so about 2-3 attributable installs a day.

- The precision of a rate depends on the number of installs, not posts: ±50% (95%) takes about 16 installs, and ±25% about 60.
- Telling two arms apart (log-rate test, 80% power, alpha 0.05): a 2× difference needs about 33 installs per arm; 1.5× needs about 95 per arm.
- Account vs account (2 arms): about 2-3 weeks for 2×, about 6-8 weeks for 1.5×.
- Format vs format: views are heavy-tailed (one viral post decides the total), so also require ≥15 posts per format and look at the per-post median next to the pooled rate. With 4-6 formats in rotation that's about 4-6 weeks before ranking formats, and only for 2× gaps.
- Trials are maybe 10-20% of installs, so trial rates per format will stay unclear for months. Use trials only at account level, and use installs as the per-format target.
- Rule: don't change the per-format strategy before 4 weeks and ≥30 attributed installs per arm. Before that, show the numbers but don't act on them.

## Sources

- Apple, campaign links (pt/ct, 24 h delay, threshold 5): https://developer.apple.com/help/app-store-connect-analytics/acquisition/campaign-links/
- Apple, custom product pages: https://developer.apple.com/app-store/custom-product-pages/ and https://developer.apple.com/help/app-store-connect-analytics/acquisition/custom-product-pages
- Google Play Install Referrer: https://developer.android.com/google/play/installreferrer ; RN wrapper: https://www.npmjs.com/package/react-native-google-play-install-referrer
- RevenueCat, "How did you hear about us" surveys: https://www.revenuecat.com/blog/growth/how-did-you-hear-about-us-surveys
- Airbridge, asking HDYHAU in-app: https://www.airbridge.io/en/blog/correctly-ask-how-did-you-hear-about-us
- TikTok PPS / last-click blind spot (vendor material): https://ads.tiktok.com/business/en/blog/measurement-attribution-adquadrant
- Branch, TikTok as a self-attributing network, 7-day window: https://www.branch.io/resources/blog/how-to-use-tiktok-to-grow-your-mobile-business/
- Bio-link requirements (1k followers or business account): https://buffer.com/resources/how-to-put-a-link-in-tiktok-bio ; https://sproutsocial.com/insights/tiktok-link-in-bio-guide/ ; https://stan.store/blog/tiktok-link-bio-requirements-2026-guide/
- TikTok analytics website clicks: https://bitly.com/blog/tiktok-analytics/ ; https://metricool.com/link-in-the-tiktok-bio/
- Per-account tracking paths (vendor, marketing-influenced): https://www.tokportal.com/learn/track-organic-tiktok-app-installs
- FTC BetterHelp order (health data to ad platforms; general knowledge, not re-checked today): https://www.ftc.gov/news-events/news/press-releases/2023/03/ftc-ban-betterhelp-revealing-consumers-data-including-sensitive-mental-health-information-facebook
- §25 TTDSG/TDDDG (device access needs consent; general knowledge): https://www.gesetze-im-internet.de/ttdsg/__25.html
- Sample sizes: own calculation, Poisson log-rate-ratio test, SE = sqrt(1/a + 1/b).
