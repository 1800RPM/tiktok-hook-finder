// UGC Studio, after posting: when to read the numbers, what they mean, and what a hit turns into.
// Pure rules only (tested in ugc_loop.test.ts); requests and storage live in ugc_studio.ts.
// The numbers come from the 10-video test plan (research/tiktok/ugc_test_2026-12/PLAN.md): over 10,000 views = make more of it.
// Early like rates are left out on purpose: in 278 face+app posts they did not predict hits.

export const HIT_PLAYS = 10_000;
export const JUDGE_HOURS = 48;
const HOUR = 3600_000;

/** Hours after posting at which the numbers are read. One missed point is made up by the next read. */
export const CHECK_HOURS = [6, 24, 48, 72, 5 * 24, 7 * 24, 10 * 24, 14 * 24, 21 * 24, 30 * 24];

const num = (v: any) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const lastSnap = (p: any) => (Array.isArray(p?.snapshots) ? p.snapshots[p.snapshots.length - 1] : null) || null;
export const playsOf = (p: any) => num(lastSnap(p)?.plays);

export type Verdict = 'hit' | 'drop';
/** hit = make more of it, drop = leave it, null = too early (or the numbers after 48 h are still missing). */
export function verdictOf(post: any): Verdict | null {
    const last = lastSnap(post);
    if (!last) return null;
    if (num(last.plays) >= HIT_PLAYS) return 'hit'; // no reason to wait for the clock
    return Date.parse(last.at) - Date.parse(post.postedAt) >= JUDGE_HOURS * HOUR ? 'drop' : null;
}

/** Is it time to read this post's numbers again? A failed read waits 6 h, so a deleted video costs little. */
export function statsDue(post: any, now = Date.now()): boolean {
    const posted = Date.parse(post?.postedAt);
    if (!Number.isFinite(posted)) return false;
    const err = Date.parse(post?.statsError?.at);
    if (Number.isFinite(err) && now - err < 6 * HOUR) return false;
    const passed = CHECK_HOURS.filter((h) => posted + h * HOUR <= now).pop();
    if (passed === undefined) return false;
    const last = Date.parse(lastSnap(post)?.at);
    return !Number.isFinite(last) || last < posted + passed * HOUR;
}

/** Follow-ups are written once per hit; a failed try is repeated after 6 h, three times at most. */
export function followupsDue(post: any, now = Date.now()): boolean {
    if (verdictOf(post) !== 'hit' || !post?.variantId || post?.followups?.at) return false;
    const tries = num(post?.followups?.tries);
    return tries < 3 && (!tries || now - Date.parse(post.followups.failedAt) >= 6 * HOUR);
}

export type LoopCall = 'hit' | 'wait' | 'best' | 'stop';
/** The one decision over all posts: feed the hits, keep going, build on the best lines, or stop. */
export function loopSummary(posts: any[]) {
    const judged = posts.filter((p) => verdictOf(p));
    const hits = judged.filter((p) => verdictOf(p) === 'hit');
    const call: LoopCall = hits.length ? 'hit' : judged.length >= 20 ? 'stop' : judged.length >= 10 ? 'best' : 'wait';
    const best = call === 'best' ? [...judged].sort((a, b) => playsOf(b) - playsOf(a)).slice(0, 2).map((p) => String(p.id)) : [];
    return { live: posts.length, judged: judged.length, hits: hits.length, call, best, hitPlays: HIT_PLAYS, judgeHours: JUDGE_HOURS, decideAt: judged.length < 10 ? 10 : 20 };
}

export const FOLLOW_AXES = [
    { id: 'line', label: 'Anders formuliert', brief: 'Same scene, same skill (and same app screen). Only the wording is new: another way into the same joke. He could put it on the clip he already has.' },
    { id: 'situation', label: 'Andere Situation', brief: 'Same line pattern and same skill, but another everyday place or time.' },
    { id: 'skill', label: 'Anderer Skill', brief: 'Same line pattern and same kind of place, but another real DBT skill or another app screen from the app facts.' },
    { id: 'feeling', label: 'Anderes Gefühl', brief: 'Same scene and same skill, but another feeling behind the line. A universal one, never a BPD behaviour as the punchline.' },
    { id: 'opening', label: 'Anderer Einstieg', brief: 'Same joke and same skill, but another first second: another face or another action on screen. The line fits what we see.' },
] as const;
export const followLabel = (id: any) => FOLLOW_AXES.find((a) => a.id === String(id))?.label || '';

export function followPrompt(winner: any, post: any): string {
    const last = lastSnap(post) || {};
    return `FOLLOW-UPS TO A HIT. This video of his reached ${num(last.plays)} views, ${num(last.likes)} likes, ${num(last.shares)} shares and ${num(last.comments)} comments. His videos usually stay far below ${HIT_PLAYS}.

THE HIT:
${JSON.stringify({ hook: winner?.hook, skill: winner?.skill, textTimeline: winner?.textTimeline, shots: winner?.shots, caption: winner?.caption }, null, 1)}

Nobody knows for certain why it worked. So each follow-up keeps everything and changes exactly ONE thing. Write exactly ${FOLLOW_AXES.length} variants, in this order:
${FOLLOW_AXES.map((a, i) => `${i + 1}. "axis":"${a.id}" - ${a.brief}`).join('\n')}

- Same format, same length, same number of text blocks and shots as the hit.
- Keep the sentence pattern of the hit recognisable (its rhythm, where the joke lands). Never copy its line word for word.
- Every video stands alone: the viewer has never seen the hit. No "part 2", no "again", no reference to an earlier video.
- Caption and pinned comment are new for every video.`;
}

/** Links from the phone's share button are short ones; only these hosts are ever opened to resolve them. */
export function tiktokLink(raw: string): { id?: string; url: string; short: boolean } | null {
    let u: URL;
    try { u = new URL(raw.trim()); } catch { return null; }
    if (!/^https?:$/.test(u.protocol) || !/^((www|m|vm|vt)\.)?tiktok\.com$/i.test(u.hostname)) return null;
    const m = u.pathname.match(/^\/@([\w.-]+)\/(video|photo)\/(\d{15,})/);
    if (m) return { id: m[3], url: `https://www.tiktok.com/@${m[1]}/${m[2]}/${m[3]}`, short: false };
    return { url: `https://${u.hostname}${u.pathname}`, short: true };
}
