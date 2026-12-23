// UGC Studio render routes: clip upload + ffmpeg render jobs + contact-sheet frames.
// Routes (see research/tiktok/outlier_finder/studio/STUDIO_SPEC.md):
//   POST /studio/upload/:variantId?slot=main|app   raw body = video file
//   POST /studio/render/:variantId                  { burnText, appClip, appStartSec?, font?, keepAudio? }
//   GET  /studio/render/:variantId                  { status, progress, error?, file?, preview?, finalCheck }
//   POST /studio/frames/:variantId                  { slot: main|app, source: upload|final, fps? } -> contact sheet
// The render honours variant.takes (in/out per clip, from the take picker) and cuts around
// variant.privacy.flags (unsafe windows in a screen recording). A render with an app clip or
// privacy flags only counts as done for posting once the rendered final.mp4 was frame-checked
// again (variant.privacy.finalReviewedAt newer than the file).
import { existsSync, mkdirSync, rmSync, renameSync, unlinkSync, writeFileSync, readFileSync, readdirSync, statSync } from "node:fs";
import { stripEmoji, textStyleFor, wrapBalanced } from "./ugc_formats";
import path from "node:path";

type Deps = {
  sendJSON: (data: any, status?: number) => Response;
  corsHeaders: Record<string, string>;
  OUTLIER_DIR: string;
  PROJECT_ROOT: string;
};

type AppClipMode = "none" | "end" | "pip" | "second-half";
type TextBlock = { from: number; to: number; text: string; role?: string; y?: number };
type Probe = { durationSec: number; width: number; height: number; hasAudio: boolean };
type Job = {
  jobId: string;
  status: "idle" | "running" | "done" | "error";
  progress: number;
  error?: string;
  file?: string;
  preview?: string;
  startedAt: number;
  finishedAt?: number;
  proc?: ReturnType<typeof Bun.spawn>;
};

const MAX_UPLOAD_BYTES = 500 * 1024 * 1024;
const W = 1080;
const H = 1920;
const FPS = 30;
const FONT_REL = "client/assets/font/TikTok_Sans/static/TikTokSans_28pt-SemiBold.ttf";
const ID_RE = /^[A-Za-z0-9_-]{1,80}$/;

const jobs = new Map<string, Job>();

// ---------- helpers ----------

type DirDeps = { OUTLIER_DIR: string };

function studioDir(deps: DirDeps) {
  return path.join(deps.OUTLIER_DIR, "studio");
}

function relToOutlier(deps: Deps, abs: string) {
  return path.relative(deps.OUTLIER_DIR, abs).split(path.sep).join("/");
}

async function runCapture(cmd: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  const proc = Bun.spawn(cmd, { stdout: "pipe", stderr: "pipe" });
  const [stdout, stderr] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text()]);
  const code = await proc.exited;
  return { code, stdout, stderr };
}

export async function probeVideo(file: string): Promise<Probe> {
  const r = await runCapture(["ffprobe", "-v", "error", "-print_format", "json", "-show_format", "-show_streams", file]);
  if (r.code !== 0) throw new Error(`ffprobe failed: ${r.stderr.trim().slice(0, 300)}`);
  const j = JSON.parse(r.stdout);
  const v = (j.streams || []).find((s: any) => s.codec_type === "video");
  if (!v) throw new Error("no video stream in file");
  let width = Number(v.width) || 0;
  let height = Number(v.height) || 0;
  // Phone clips carry a rotation (side data or tag); ffmpeg auto-rotates on decode, so report the displayed size.
  let rot = Number(v.tags?.rotate || 0);
  for (const sd of v.side_data_list || []) if (sd.rotation != null) rot = Number(sd.rotation);
  if (Math.abs(rot) % 180 === 90) [width, height] = [height, width];
  const durationSec = Number(j.format?.duration) || Number(v.duration) || 0;
  const hasAudio = (j.streams || []).some((s: any) => s.codec_type === "audio");
  return { durationSec, width, height, hasAudio };
}

/** Escape a filesystem path for use inside a single-quoted filter option value. */
function ffPath(p: string) {
  return p.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "'\\''");
}

function fmtSec(n: number) {
  return (Math.round(n * 10) / 10).toFixed(1);
}

// ---------- takes + privacy segments ----------

type Span = { from: number; to: number };

/** The parts of a clip that survive the take pick (in/out) and the privacy flags (cut out). */
export function keptSegments(durationSec: number, take: { inSec?: number; outSec?: number } | undefined, flags: Span[]): Span[] {
  const dur = Math.max(0, durationSec);
  let a = Math.max(0, Number(take?.inSec) || 0);
  let b = Number(take?.outSec) || 0;
  if (!(b > a)) b = dur;
  b = Math.min(b, dur);
  if (!(b - a > 0.05)) { a = 0; b = dur; }
  // merge + sort the cut windows
  const cuts = flags
    .map((f) => ({ from: Math.max(a, Number(f.from) || 0), to: Math.min(b, Number(f.to) || 0) }))
    .filter((f) => f.to - f.from > 0.01)
    .sort((x, y) => x.from - y.from);
  const merged: Span[] = [];
  for (const c of cuts) {
    const last = merged[merged.length - 1];
    if (last && c.from <= last.to + 0.05) last.to = Math.max(last.to, c.to);
    else merged.push({ ...c });
  }
  const kept: Span[] = [];
  let cursor = a;
  for (const c of merged) {
    if (c.from - cursor > 0.15) kept.push({ from: cursor, to: c.from });
    cursor = Math.max(cursor, c.to);
  }
  if (b - cursor > 0.15) kept.push({ from: cursor, to: b });
  return kept;
}

const spanSum = (segs: Span[]) => segs.reduce((acc, s) => acc + (s.to - s.from), 0);

/** trim+concat chain for one video input; `post` filters run once on the joined stream. */
function segChain(f: string[], inputIdx: number, segs: Span[], post: string, out: string) {
  const tail = post ? `,${post}` : '';
  if (segs.length <= 1) {
    const s = segs[0];
    const trim = s ? `trim=${s.from.toFixed(3)}:${s.to.toFixed(3)},` : '';
    f.push(`[${inputIdx}:v]${trim}setpts=PTS-STARTPTS${tail}[${out}]`);
    return;
  }
  segs.forEach((s, k) => f.push(`[${inputIdx}:v]trim=${s.from.toFixed(3)}:${s.to.toFixed(3)},setpts=PTS-STARTPTS[${out}_s${k}]`));
  f.push(`${segs.map((_, k) => `[${out}_s${k}]`).join('')}concat=n=${segs.length}:v=1:a=0${tail}[${out}]`);
}

/** Same for the audio of one input. */
function segChainAudio(f: string[], inputIdx: number, segs: Span[], post: string, out: string) {
  const tail = post ? `,${post}` : '';
  if (segs.length <= 1) {
    const s = segs[0];
    const trim = s ? `atrim=${s.from.toFixed(3)}:${s.to.toFixed(3)},` : '';
    f.push(`[${inputIdx}:a]${trim}asetpts=PTS-STARTPTS${tail}[${out}]`);
    return;
  }
  segs.forEach((s, k) => f.push(`[${inputIdx}:a]atrim=${s.from.toFixed(3)}:${s.to.toFixed(3)},asetpts=PTS-STARTPTS[${out}_s${k}]`));
  f.push(`${segs.map((_, k) => `[${out}_s${k}]`).join('')}concat=n=${segs.length}:v=0:a=1${tail}[${out}]`);
}

function privacyFlagsFor(variant: any, slot: 'main' | 'app'): Span[] {
  const flags = Array.isArray(variant?.privacy?.flags) ? variant.privacy.flags : [];
  return flags.filter((fl: any) => fl && (fl.slot || 'app') === slot).map((fl: any) => ({ from: Number(fl.from) || 0, to: Number(fl.to) || 0 }));
}

function renderMetaFile(deps: DirDeps, id: string) {
  return path.join(studioDir(deps), 'renders', id, 'render.json');
}

/** Whether this variant's finished render still needs (or passed) the privacy re-check. */
export function renderFinalCheck(deps: DirDeps, variantId: string, variant?: any): { required: boolean; reviewedAt: string | null; stale: boolean; ok: boolean } {
  const v = variant === undefined ? readVariant(deps, variantId) : variant;
  const finalFile = path.join(studioDir(deps), 'renders', variantId, 'final.mp4');
  let meta: any = null;
  try { meta = JSON.parse(readFileSync(renderMetaFile(deps, variantId), 'utf8')); } catch { /* no meta yet */ }
  const flags = Array.isArray(v?.privacy?.flags) ? v.privacy.flags : [];
  const required = Boolean(meta?.usedApp || flags.length);
  const reviewedAt = typeof v?.privacy?.finalReviewedAt === 'string' ? v.privacy.finalReviewedAt : null;
  let fresh = false;
  try {
    // reviewed after the file was rendered (1 s slack for fs timestamp rounding)
    fresh = Boolean(reviewedAt) && existsSync(finalFile) && Date.parse(reviewedAt!) >= statSync(finalFile).mtimeMs - 1000;
  } catch { fresh = false; }
  return { required, reviewedAt, stale: required && Boolean(reviewedAt) && !fresh, ok: !required || fresh };
}

function readVariant(deps: DirDeps, id: string): any | null {
  const f = path.join(studioDir(deps), "variants.json");
  if (!existsSync(f)) return null;
  try {
    const j = JSON.parse(readFileSync(f, "utf8"));
    return (j.variants || []).find((v: any) => v.id === id) || null;
  } catch {
    return null;
  }
}

/** After a successful render: idea/ready/filmed -> edited. Re-reads right before an atomic write. */
function markVariantEdited(deps: Deps, id: string) {
  const f = path.join(studioDir(deps), "variants.json");
  if (!existsSync(f)) return;
  try {
    const j = JSON.parse(readFileSync(f, "utf8"));
    const v = (j.variants || []).find((x: any) => x.id === id);
    if (!v || !["idea", "ready", "filmed"].includes(v.status)) return;
    v.status = "edited";
    v.updatedAt = new Date().toISOString();
    const tmp = `${f}.${process.pid}.${Date.now()}.tmp`;
    writeFileSync(tmp, JSON.stringify(j, null, 2) + "\n", "utf8");
    renameSync(tmp, f);
  } catch (e) {
    console.warn("[ugc_render] could not mark variant edited:", (e as Error).message);
  }
}

// ---------- upload ----------

async function handleUpload(req: Request, variantId: string, url: URL, deps: Deps): Promise<Response> {
  const slot = url.searchParams.get("slot") || "main";
  if (slot !== "main" && slot !== "app") return deps.sendJSON({ error: "slot must be main or app" }, 400);
  const len = Number(req.headers.get("content-length") || 0);
  if (len > MAX_UPLOAD_BYTES) return deps.sendJSON({ error: "file too large (max 500 MB)" }, 413);
  if (!req.body) return deps.sendJSON({ error: "empty body" }, 400);
  if (jobs.get(variantId)?.status === "running") return deps.sendJSON({ error: "a render is running for this variant" }, 409);

  const dir = path.join(studioDir(deps), "uploads", variantId);
  mkdirSync(dir, { recursive: true });
  const final = path.join(dir, `${slot}.mp4`);
  const part = path.join(dir, `${slot}.upload.part`);
  const sink = Bun.file(part).writer();
  let total = 0;
  try {
    for await (const chunk of req.body as any as AsyncIterable<Uint8Array>) {
      total += chunk.byteLength;
      if (total > MAX_UPLOAD_BYTES) throw Object.assign(new Error("file too large (max 500 MB)"), { status: 413 });
      sink.write(chunk);
    }
    await sink.end();
  } catch (e: any) {
    try { await sink.end(); } catch {}
    try { unlinkSync(part); } catch {}
    return deps.sendJSON({ error: e.message || "upload failed" }, e.status || 500);
  }
  if (total === 0) {
    try { unlinkSync(part); } catch {}
    return deps.sendJSON({ error: "empty body" }, 400);
  }
  let probe: Probe;
  try {
    probe = await probeVideo(part);
  } catch (e: any) {
    try { unlinkSync(part); } catch {}
    return deps.sendJSON({ error: `not a readable video: ${e.message}` }, 400);
  }
  try { if (existsSync(final)) unlinkSync(final); } catch {}
  renameSync(part, final);
  return deps.sendJSON({
    ok: true,
    file: relToOutlier(deps, final),
    durationSec: Math.round(probe.durationSec * 100) / 100,
    width: probe.width,
    height: probe.height,
    sizeBytes: total,
    hasAudio: probe.hasAudio,
  });
}

// ---------- render ----------

type RenderOpts = { burnText: boolean; appClip: AppClipMode; appStartSec?: number; keepAudio: boolean; textHigh?: boolean };

function buildTextFilters(blocks: TextBlock[], family: string, tmpDir: string, fontFile: string, highText: boolean, inLabel: string, outLabel: string): string {
  const parts: string[] = [];
  let cur = inLabel;
  blocks.forEach((b, i) => {
    // Size per format: big hook line, smaller paragraph, dark label for the reaction (our app screens are white).
    // drawtext's own line pitch is ~1.3 em; the negative spacing gives TikTok's tighter ~1.2 em.
    const { fontSize, wrap, lineSpacing, look } = textStyleFor(family, b.role);
    const lines = wrapBalanced(stripEmoji(b.text), wrap);
    if (!lines.length) return;
    const tf = path.join(tmpDir, `text_${i}.txt`);
    writeFileSync(tf, lines.join("\n"), "utf8");
    // Centre of the text block at 34 % of the height; with a PiP on screen the block sits right under the top safe zone.
    const own = Number(b.y);
    const y = own > 0 && own < 1 ? String(Math.round(H * own)) : highText ? String(Math.round(H * 0.165)) : `${Math.round(H * 0.34)}-text_h/2`;
    const next = `t${i}`;
    const from = Math.max(0, Number(b.from) || 0);
    const to = Math.max(from + 0.1, Number(b.to) || from + 3);
    parts.push(
      `[${cur}]drawtext=fontfile='${ffPath(fontFile)}':textfile='${ffPath(tf)}':expansion=none:` +
        `fontsize=${fontSize}:line_spacing=${lineSpacing}:text_align=center:` +
        (look === "label"
          ? `fontcolor=white:box=1:boxcolor=0x111111:boxborderw=20|28:`
          : `fontcolor=white:borderw=${family ? 4 : 2}:bordercolor=black@${family ? 0.85 : 0.55}:shadowcolor=black@0.45:shadowx=0:shadowy=3:`) +
        `x=(w-text_w)/2-${Math.round(W * 0.03)}:y=${y}:enable='between(t,${from.toFixed(2)},${to.toFixed(2)})'[${next}]`,
    );
    cur = next;
  });
  if (!parts.length) return `[${inLabel}]null[${outLabel}]`;
  parts.push(`[${cur}]null[${outLabel}]`);
  return parts.join(";");
}

async function runRender(job: Job, variantId: string, variant: any, opts: RenderOpts, deps: Deps) {
  const upDir = path.join(studioDir(deps), "uploads", variantId);
  const outDir = path.join(studioDir(deps), "renders", variantId);
  const tmpDir = path.join(outDir, "tmp");
  const mainFile = path.join(upDir, "main.mp4");
  const appFile = path.join(upDir, "app.mp4");
  const finalFile = path.join(outDir, "final.mp4");
  const partFile = path.join(outDir, "final.part.mp4");
  const previewFile = path.join(outDir, "preview.jpg");
  const fontFile = path.join(deps.PROJECT_ROOT, FONT_REL);
  try {
    mkdirSync(tmpDir, { recursive: true });
    const timeline: TextBlock[] = Array.isArray(variant?.textTimeline) ? variant.textTimeline : [];
    writeFileSync(
      path.join(outDir, "text.txt"),
      timeline.map((b) => `${fmtSec(b.from)}-${fmtSec(b.to)}s  ${String(b.text || "").replace(/\s*\n\s*/g, " ")}`).join("\n") + "\n",
      "utf8",
    );

    const main = await probeVideo(mainFile);
    if (main.durationSec <= 0) throw new Error("main clip has no duration");
    const useApp = opts.appClip !== "none";
    const app = useApp ? await probeVideo(appFile) : null;

    // Take pick (in/out from the contact sheet) + privacy cuts (unsafe windows) per clip.
    const takes = variant?.takes && typeof variant.takes === "object" ? variant.takes : {};
    const mainSegs = keptSegments(main.durationSec, takes.main, privacyFlagsFor(variant, "main"));
    const appSegs = useApp ? keptSegments(app!.durationSec, takes.app, privacyFlagsFor(variant, "app")) : [];
    if (!mainSegs.length) throw new Error("the take pick and privacy cuts leave nothing of the main clip");
    if (useApp && !appSegs.length) throw new Error("the take pick and privacy cuts leave nothing of the app clip");
    const mainDur = spanSum(mainSegs);
    const appDur = useApp ? spanSum(appSegs) : 0;

    const fit = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,fps=${FPS},format=yuv420p`;
    const f: string[] = [];
    let total = mainDur;
    let mainAudioDur = mainDur;
    const highText = opts.appClip === "pip" || opts.textHigh === true;

    if (opts.appClip === "none") {
      segChain(f, 0, mainSegs, fit, "base");
    } else if (opts.appClip === "end") {
      segChain(f, 0, mainSegs, fit, "m");
      segChain(f, 1, appSegs, fit, "a");
      f.push(`[m][a]concat=n=2:v=1:a=0[base]`);
      total = mainDur + appDur;
    } else if (opts.appClip === "second-half") {
      const half = mainDur / 2;
      segChain(f, 0, mainSegs, fit, "mfull");
      f.push(`[mfull]trim=0:${half.toFixed(3)},setpts=PTS-STARTPTS[m]`);
      segChain(f, 1, appSegs, fit, "a");
      f.push(`[m][a]concat=n=2:v=1:a=0[base]`);
      total = half + appDur;
      mainAudioDur = half;
    } else if (opts.appClip === "pip") {
      const start = Math.max(0, Math.min(Number(opts.appStartSec) || 0, Math.max(0, mainDur - 0.5)));
      const pw = Math.round((W * 0.42) / 2) * 2;
      let ph = Math.round((pw * (app!.height / app!.width)) / 2) * 2;
      const maxPh = Math.round(H * 0.75) - Math.round(H * 0.165) - 260; // leave room for text under the top safe zone
      let scale = `scale=${pw}:${ph}`;
      if (ph > maxPh) {
        ph = maxPh - (maxPh % 2);
        scale = `scale=${pw}:${ph}:force_original_aspect_ratio=increase,crop=${pw}:${ph}`;
      }
      const r = 36;
      const px = Math.round(W * 0.05);
      const py = Math.round(H * 0.75) - 24 - ph; // bottom edge just above the bottom 25 % safe zone
      const alpha =
        `if(gt(abs(W/2-X),W/2-${r})*gt(abs(H/2-Y),H/2-${r}),` +
        `if(lte(hypot(${r}-(W/2-abs(W/2-X)),${r}-(H/2-abs(H/2-Y))),${r}),255,0),255)`;
      segChain(f, 0, mainSegs, fit, "m");
      segChain(
        f, 1, appSegs,
        `${scale},setsar=1,fps=${FPS},format=yuva420p,geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='${alpha}',setpts=PTS-STARTPTS+${start.toFixed(3)}/TB`,
        "p",
      );
      f.push(`[m][p]overlay=x=${px}:y=${py}:eof_action=pass:format=auto,format=yuv420p[base]`);
    }

    let vOut = "base";
    if (opts.burnText && timeline.length) {
      if (!existsSync(fontFile)) throw new Error(`font missing: ${FONT_REL}`);
      f.push(buildTextFilters(timeline, String(variant?.family || ""), tmpDir, fontFile, highText, "base", "vout"));
      vOut = "vout";
    }

    const args = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-nostats", "-progress", "pipe:1", "-i", mainFile];
    if (useApp) args.push("-i", appFile);
    const silentIdx = useApp ? 2 : 1;
    args.push("-f", "lavfi", "-i", `anullsrc=channel_layout=stereo:sample_rate=44100`);
    let aMap = `${silentIdx}:a`;
    if (opts.keepAudio && main.hasAudio) {
      // the audio follows the same take/privacy segments as the main video
      segChainAudio(f, 0, mainSegs, "", "afull");
      f.push(`[afull]atrim=0:${mainAudioDur.toFixed(3)},asetpts=PTS-STARTPTS,aresample=44100,apad[aout]`);
      aMap = "[aout]";
    }
    args.push(
      "-filter_complex", f.join(";"),
      "-map", `[${vOut}]`, "-map", aMap,
      "-t", total.toFixed(3),
      "-r", String(FPS),
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-profile:v", "high", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-ac", "2",
      "-movflags", "+faststart",
      "-f", "mp4", partFile,
    );

    const proc = Bun.spawn(args, { stdout: "pipe", stderr: "pipe" });
    job.proc = proc;
    const errPromise = new Response(proc.stderr).text();
    const reader = (proc.stdout as ReadableStream<Uint8Array>).getReader();
    const dec = new TextDecoder();
    let buf = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let nl: number;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        const m = /^out_time_(?:us|ms)=(\d+)/.exec(line);
        if (m && total > 0) job.progress = Math.max(job.progress, Math.min(0.97, Number(m[1]) / 1e6 / total));
      }
    }
    const code = await proc.exited;
    const stderr = await errPromise;
    job.proc = undefined;
    if (code !== 0) throw new Error(`ffmpeg exited ${code}: ${stderr.trim().split("\n").slice(-4).join(" | ").slice(0, 600)}`);

    if (existsSync(finalFile)) unlinkSync(finalFile);
    renameSync(partFile, finalFile);
    const pv = await runCapture([
      "ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-ss", String(Math.min(1, total / 2)), "-i", finalFile,
      "-frames:v", "1", "-q:v", "3", previewFile,
    ]);
    if (pv.code !== 0) console.warn("[ugc_render] preview failed:", pv.stderr.slice(0, 200));

    job.status = "done";
    job.progress = 1;
    job.file = relToOutlier(deps, finalFile);
    job.preview = existsSync(previewFile) ? relToOutlier(deps, previewFile) : undefined;
    // What went into this render; the privacy gate reads usedApp to know a re-check is due.
    try {
      writeFileSync(renderMetaFile(deps, variantId), JSON.stringify({
        at: new Date().toISOString(), appClip: opts.appClip, usedApp: useApp, keepAudio: opts.keepAudio,
        mainSegs, appSegs, totalSec: Math.round(total * 100) / 100,
      }, null, 2) + "\n", "utf8");
    } catch (e) { console.warn("[ugc_render] could not write render.json:", (e as Error).message); }
    markVariantEdited(deps, variantId);
  } catch (e: any) {
    job.status = "error";
    job.error = e?.message || String(e);
    try { if (existsSync(partFile)) unlinkSync(partFile); } catch {}
  } finally {
    job.finishedAt = Date.now();
    try { rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}

async function handleRenderStart(req: Request, variantId: string, deps: Deps): Promise<Response> {
  const running = jobs.get(variantId);
  if (running?.status === "running") return deps.sendJSON({ error: "render already running", jobId: running.jobId }, 409);
  let body: any = {};
  try { body = await req.json(); } catch {}
  const appClip: AppClipMode = ["none", "end", "pip", "second-half"].includes(body.appClip) ? body.appClip : "none";
  if (body.font && body.font !== "tiktok") return deps.sendJSON({ error: "font must be 'tiktok'" }, 400);
  const variant = readVariant(deps, variantId);
  if (!variant) return deps.sendJSON({ error: "variant not found" }, 404);
  const upDir = path.join(studioDir(deps), "uploads", variantId);
  if (!existsSync(path.join(upDir, "main.mp4"))) return deps.sendJSON({ error: "upload the main clip first" }, 400);
  if (appClip !== "none" && !existsSync(path.join(upDir, "app.mp4")))
    return deps.sendJSON({ error: `appClip '${appClip}' needs the app clip uploaded (slot=app)` }, 400);

  const job: Job = { jobId: `${variantId}-${Date.now().toString(36)}`, status: "running", progress: 0, startedAt: Date.now() };
  jobs.set(variantId, job);
  const opts: RenderOpts = {
    burnText: body.burnText !== false,
    appClip,
    appStartSec: body.appStartSec != null ? Number(body.appStartSec) : undefined,
    keepAudio: body.keepAudio === true,
    textHigh: body.textPos === "high",
  };
  void runRender(job, variantId, variant, opts, deps);
  return deps.sendJSON({ jobId: job.jobId });
}

function handleRenderStatus(variantId: string, deps: Deps): Response {
  const job = jobs.get(variantId);
  if (job) {
    return deps.sendJSON({
      status: job.status,
      progress: Math.round(job.progress * 1000) / 1000,
      error: job.error,
      file: job.file,
      preview: job.preview,
      jobId: job.jobId,
      elapsedSec: Math.round(((job.finishedAt || Date.now()) - job.startedAt) / 100) / 10,
      ...(job.status === "done" ? { finalCheck: renderFinalCheck(deps, variantId) } : {}),
    });
  }
  // No job in memory (e.g. after a server restart): report a finished render from disk.
  const outDir = path.join(studioDir(deps), "renders", variantId);
  const finalFile = path.join(outDir, "final.mp4");
  if (existsSync(finalFile) && statSync(finalFile).size > 0) {
    const previewFile = path.join(outDir, "preview.jpg");
    return deps.sendJSON({
      status: "done",
      progress: 1,
      file: relToOutlier(deps, finalFile),
      preview: existsSync(previewFile) ? relToOutlier(deps, previewFile) : undefined,
      finalCheck: renderFinalCheck(deps, variantId),
    });
  }
  return deps.sendJSON({ status: "idle", progress: 0 });
}

// ---------- contact-sheet frames (take picker at ~2 fps, privacy review at 8 fps) ----------

const FRAMES_MAX = 1200;

async function handleFrames(req: Request, variantId: string, deps: Deps): Promise<Response> {
  let body: any = {};
  try { body = await req.json(); } catch { /* defaults below */ }
  const source = body.source === "final" ? "final" : "upload";
  const slot = body.slot === "app" ? "app" : "main";
  const fps = Math.min(10, Math.max(0.2, Number(body.fps) || (source === "final" ? 8 : 2)));
  const src = source === "final"
    ? path.join(studioDir(deps), "renders", variantId, "final.mp4")
    : path.join(studioDir(deps), "uploads", variantId, `${slot}.mp4`);
  if (!existsSync(src)) {
    return deps.sendJSON({ error: source === "final" ? "no finished render for this variant" : `no ${slot} clip uploaded for this variant` }, 404);
  }
  const probe = await probeVideo(src);
  const expected = Math.ceil(Math.max(0.1, probe.durationSec) * fps);
  if (expected > FRAMES_MAX) {
    return deps.sendJSON({ error: `${probe.durationSec.toFixed(0)} s at ${fps} fps would be ${expected} frames (max ${FRAMES_MAX}). Trim the clip or lower fps.` }, 400);
  }
  const dir = path.join(studioDir(deps), "frames", variantId, source === "final" ? "final" : slot);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  // 480 px tall JPEGs: small enough for a grid, legible enough to spot a name or a diary entry.
  const r = await runCapture([
    "ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", src,
    "-vf", `fps=${fps},scale=-2:480`, "-q:v", "4", path.join(dir, "f_%04d.jpg"),
  ]);
  if (r.code !== 0) return deps.sendJSON({ error: `frame extraction failed: ${r.stderr.trim().slice(0, 300)}` }, 500);
  const files = readdirSync(dir).filter((n) => /^f_\d{4}\.jpg$/.test(n)).sort();
  const frames = files.map((name, i) => ({
    t: Math.round((i / fps) * 100) / 100,
    file: relToOutlier(deps, path.join(dir, name)),
  }));
  return deps.sendJSON({ ok: true, source, slot: source === "final" ? undefined : slot, fps, durationSec: Math.round(probe.durationSec * 100) / 100, frames });
}

// ---------- router ----------

export async function handleRenderRoute(
  req: Request,
  cleanPath: string,
  method: string,
  url: URL,
  deps: Deps,
): Promise<Response | null> {
  const m = /^\/studio\/(upload|render|frames)\/([^/]+)$/.exec(cleanPath);
  if (!m) return null;
  const kind = m[1];
  const variantId = decodeURIComponent(m[2]);
  if (!ID_RE.test(variantId)) return deps.sendJSON({ error: "bad variant id" }, 400);
  try {
    if (kind === "upload" && method === "POST") return await handleUpload(req, variantId, url, deps);
    if (kind === "render" && method === "POST") return await handleRenderStart(req, variantId, deps);
    if (kind === "render" && method === "GET") return handleRenderStatus(variantId, deps);
    if (kind === "frames" && method === "POST") return await handleFrames(req, variantId, deps);
    return deps.sendJSON({ error: "method not allowed" }, 405);
  } catch (e: any) {
    console.error("[ugc_render]", e);
    return deps.sendJSON({ error: e?.message || "render route failed" }, 500);
  }
}
