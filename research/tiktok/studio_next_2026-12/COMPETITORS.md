# Studio next: competitor tools and slideshow playbooks (2026-12-12)

Web research, standard search. Almost all numbers are self-reported by founders or vendor
blogs. Treat them as direction, not as benchmarks. Quotes are kept under 15 words.

## 1. Tools

### ReelFarm (reel.farm)
- Features: "Autopilot" per connected TikTok/IG account (posts per day + times, e.g. 2/day),
  publish direct or as draft, clone a viral post from a pasted link, images from Pinterest
  boards / Google Images / App Store screenshots or uploads, 4:5, 9:16, 1:1, 135+ languages,
  "Formats" view with 30-day average views per format plus "auto-learning", REST API + MCP.
- Pricing: $19 (25 slideshows) to $349/mo (1,500). No trial.
- Claims: "660M+ views, 36k+ users"; one TikTok Shop affiliate $96k in 30 days.
- Tactics implied: one fixed format per account, 2+ posts/day, per-format performance view.

### post-bridge (post-bridge.com)
- Features: cross-posting to 10 platforms, carousels, bulk scheduling, multiple accounts per
  platform, API + MCP (Claude/ChatGPT), analytics (beta), warm-up guide in FAQ.
- Pricing: $39/mo for 15 accounts; $99/mo for 99+ accounts. Claims 3.95M posts published.
- Tactic: testimonial cites 4 videos a day on every platform (cross-post the same asset).

### Blotato
- Features: AI carousel/slideshow render via API, n8n/Make templates (AI writes copy, renders,
  publishes), any JPG array becomes a TikTok slideshow, MCP. New: analytics of top posts
  ("turn last week's winners into new ideas"), unified comment + DM inbox, ManyChat-style
  keyword comment-to-DM automations. DM/comment features are Facebook + Instagram only.
- Cost: ~$0.05 per carousel (n8n template estimate); $29/mo for 20 accounts.

### Larry (OpenClaw agent by Oliver Henry) and clones (Postiz "ashen" case)
- Features: agent with skill + memory files; gpt-image portrait 1024x1536, "iPhone photo"
  prompts, one room description reused across slides; 6 slides; text at 6.5% font size;
  overnight Batch API (cost $0.50 -> $0.25 per post); uploads as private TikTok draft via
  Postiz; human adds trending sound + caption (~60 s/post).
- Learning loop: logs every post + views to memory; RevenueCat pulls MRR, trials, conversions;
  skill file rewritten after each failure.
- Hook finding: winners = other person + conflict + reveal + changed mind. Self-focused
  feature/price hooks stayed under 3k views. Brainstorm 10-15 hooks, filter by
  "who is the other person, what is the conflict?"
- Results (1 week, self-reported): 500k+ views, 4 posts over 100k, 108 payers, ~$588 MRR.
- ashen variant: 3-day human warm-up on the posting phone, 3 posts/day (9/12/5 EST),
  3 slides (hook, value, CTA on last slide), agent picks trending audio on an Android phone
  via ADB before publishing. Result: only 100+ downloads.

### SlideshowAI
- No TikTok marketing product of that name found; "Slideshow AI" on iOS is a deck maker.
  Skip.

### Captions / Mirage
- Video, not slideshows: Ad Studio makes 25 ads per set from hooks x AI creators x music;
  "AI Twin" from a 1-minute recording; dubbing into 30+ languages with lip sync.
- Relevance: only for later UGC video tests (founder twin, language dubs).

### Others seen
- TokPortal (managed accounts + warming + comment API), Genviral, Noise / Sideshift /
  viral.app (pay-per-view creator networks), Shortimize (multi-account analytics).

## 2. Playbooks and case studies

- Scanemon / Cardstock (Kyle, via Stork.ai): $120k/mo claimed; one format repeated, 5-8
  slides, explicit download CTA at the end, test first on own phone accounts, then scale by
  paying creators per view (Noise) to post the templates.
- Superwall case (affirmations app, ~100k downloads, $25k MRR): best videos ~10%
  view-to-download; a 5M-view stunt with no demo gave only ~2k downloads. Template = hook,
  app demo, CTA. App name dropped casually so comments ask "what app?"; bio link + ManyChat.
  ~40 mid-tier creators (50k-250k) via Sideshift at ~$1 CPM; 10-20 stayed strong. Two-frame
  slideshow "crash out" trend remix: 12-13M views, 10-15k downloads.
  Onboarding fixes moved completion from ~55% to 85-90%.
- Nic Weber / Noise (Superwall podcast): installs at ~$0.30 via creator network; 4-word hook
  change = 22M views vs flop; split "awareness UGC" from "retargeting slideshows" that
  convert; copy proven content; niches have a daily views ceiling.
- Astroapp (Shortimize): main account 385 slideshows in 105 days (~3.7/day, up to 5/day),
  median 37k views, reveal on the last slide forces full swipe; language-specific accounts
  claimed 5x views (unverified; same template duplication is a spam risk).
- Dumbphone (Shortimize): 2.4M views, 20k downloads, $9k MRR in 78 days; one bookmarked
  video had 10.1k saves. Simple phone-filmed demo of the actual screen.
- TokPortal app-slideshow guide: 5 accounts x 5 angles to start (2 on small budget), 1-2
  posts/account/day for 40+ days, 6 slides (hook, context, step, product, payoff, next
  step), app at slide 4-5 in lists, last slide names the app. Founder replies to real
  questions naming the feature; log recurring questions. Judge by activated users, compare
  posts at the same age. Warns against AI influencer personas and invented testimonials.
- Genviral SaaS guide: per-account landing page/UTM, "how did you hear about us" in app,
  correlate post spikes with install spikes, track installs per view, privatise flops
  instead of deleting.
- TikTok SEO (Hootsuite, Metricool, CapCut): search reads caption, on-screen text and audio.
  Put the search phrase on slide 1 and in the first caption line. Since ~April 2026 creators
  reportedly see and can edit the search keywords TikTok assigned to a post.
- Spark Ads (TikTok docs, Adcore, RocketShip): boost an existing organic post with the App
  Install objective; engagement stays on the post. Boost only proven winners. Case studies:
  Photomyne 27.5% CVR; Loora 25k installs in 2 months, CPI -67% (vendor figures).
- Attribution caveats (RevenueCat, Airbridge): HDYHAU surveys over-credit familiar channels
  but are one of few cross-checks for organic social.

## 3. Tactic summary across sources

- Accounts: 1 founder/brand account + 2-5 distinct-angle accounts is the legit range.
- Frequency: 1-2/day/account for 40 days (TokPortal) up to 3-5/day (Astroapp, ReelFarm).
- Warm-up: 3 days of normal human use of the niche on the posting device.
- Sound: added by hand or on-device at publish; trending sound per post (API cannot).
- CTA: last slide, or app as step 4-5 of a list; casual name drop invites "what app?".
- Comments: founder answers naming the app; log questions as next topics.
- Link in bio: standard; ManyChat comment-to-DM only on Instagram so far.
- Attribution: RevenueCat trends, HDYHAU, per-account links/landing pages, spike matching.

## 4. What the Studio probably lacks, ranked by likely impact on installs

1. Install attribution per post and format. Studio tracks day-7 views, not installs.
   Add: onboarding question "which post brought you?" with format thumbnails, App Store
   campaign links (pt/ct) or custom product page per account in bio, RevenueCat/PostHog
   install + trial spikes joined to post times; report installs per 1k views by format.
   Sources: Larry, Genviral, TokPortal, Superwall.
2. Views-vs-conversion diagnosis loop. High views + no installs = fix demo/CTA slide;
   low views = fix hook. Write each lesson back into the generator prompt rules
   automatically (Larry memory/skill files; Superwall "no demo, no downloads").
3. Comment engine. Casual app-name drop in copy, founder-account reply drafts that name
   the DBT skill + app, reply-with-slideshow to good comments, and a question log that
   feeds the topic bags. Sources: Superwall, TokPortal, Blotato inbox.
4. Spark Ads on proven winners. Small daily budget, App Install objective, only posts above
   e.g. 2x account median with good saves. Gives clean paid CPI as a benchmark for organic.
   Sources: TikTok Spark Ads docs, Adcore, RocketShip.
5. Paid creator distribution of Studio templates. Send the best clone templates to real
   creators on a pay-per-view marketplace (~$1 CPM, cap budgets). Sources: Superwall
   (Sideshift), Stork/Noise, viral.app, Airbridge (warns: cap per-view pay).
6. Demo slide quality check in the pre-post scorer: does a slide show the actual app screen
   doing the promised thing? Superwall: demo videos convert ~10% vs stunt ~0.04%.
7. TikTok search SEO pass: keyword on slide 1 + first caption line; check TikTok's assigned
   keywords after posting. Sources: Hootsuite, Metricool, CapCut.
8. Hook brainstorm filter "other person + conflict + changed mind" as a hook-bank tag and
   generator mode. Source: Larry.
9. Cadence planner + kill rule: 1-2/day/account for 40 days per angle, compare posts at the
   same age, privatise flops. Sources: TokPortal, Genviral.
10. Distinct-language or distinct-angle second accounts (e.g. DE, ES) with genuinely
    different content, not duplicates. Source: Shortimize Astroapp (unverified 5x claim).
11. Batch-API overnight image generation to halve image cost. Source: Larry.

Out of Studio scope but high leverage: onboarding/paywall that repeats the slideshow's
promise (Superwall: completion 55% -> 85-90%).

## 5. Avoid

- Account farms, device/proxy evasion for many accounts, rented or bought accounts.
- Automated "warming" bots, bought views, likes or comments, engagement pods.
- Fake testimonials or fake "I found this app" discovery stories (also UWG risk in DE).
- Undisclosed AI persona: TikTok requires labels on realistic AI content; TokPortal advises
  against AI influencer personas. Review the Studio persona account against this.
- Duplicating the same template across many accounts (spam pattern).
- Unverified "suspicious" Larry skill clones on ClawHub; read code before installing.

## Sources
- https://reel.farm
- https://www.post-bridge.com
- https://www.blotato.com/blog/automate-tiktok-slideshows
- https://help.blotato.com/faqs
- https://www.sabrina.dev/p/blotato-launches-analytics-messaging-dm-automations
- https://n8n.io/workflows/8559-create-and-post-social-media-carousels-across-5-platforms-with-ai-and-blotato/
- https://youmind.com/landing/x-viral-articles/viral-tiktok-ai-agent-guide
- https://www.stack-junkie.com/blog/how-to-automate-tiktok-marketing-with-openclaw-larry-skill-deep-dive
- https://clawhub.ai/sonnenberglauramarie-afk/larry-tiktok-agent
- https://postiz.com/blog/automate-tiktok-slideshow-marketing-ai-agents-postiz
- https://www.stork.ai/blog/the-120kmonth-tiktok-slideshow-hack
- https://superwall.com/blog/copy-this-strategy-itll-blow-up-your-app
- https://www.buzzsprout.com/2522779/episodes/18591716-nic-weber-meet-the-guy-who-solved-tiktok
- https://www.shortimize.com/blog/tiktok-multi-account-slideshow-strategy-making-50m-views-per-month/
- https://www.shortimize.com/blog/20k-downloads-and-9k-mrr-in-78-days-how-this-indie-app-turned-minimalism-into-millions-of-views
- https://www.tokportal.com/learn/grow-app-slideshows
- https://www.genviral.io/blog/tiktok-growth-strategies-for-saas
- https://help.captions.ai/docs/project/ad-studio
- https://techcrunch.com/?p=3042272
- https://ads.tiktok.com/help/article/spark-ads
- https://www.adcore.com/blog/tiktok-spark-ads/
- https://www.rocketshiphq.com/tiktok-spark-ads-guide/
- https://www.tiktok.com/business/vi/inspiration/loora-ai
- https://blog.hootsuite.com/tiktok-seo/
- https://metricool.com/tiktok-seo/
- https://www.capcut.com/create/tiktok-caption-keywords-search-seo
- https://www.revenuecat.com/blog/growth/how-did-you-hear-about-us-surveys
- https://www.airbridge.io/en/blog/correctly-ask-how-did-you-hear-about-us
- https://www.airbridge.io/en/resources/handbook/ugc/10-paying-creators
- https://viral.app/blog/guides/best-ugc-platforms-creators-brands
