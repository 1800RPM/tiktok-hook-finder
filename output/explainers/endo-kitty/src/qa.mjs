// QA for a rendered Kittie job (framework part H).
//   node src/qa.mjs <job-dir>
// Technical: ffprobe on final.mp4 (H.264, AAC, 1080x1920, 30 fps, audio present, audio and video length
// match the cue sheet). Visual: native frames at the framework's eight places (first hook frame, densest
// caption beat, first UI beat, strongest reaction video cut, panic peak, soft truth, gatekeep, CTA and the
// real last frame) into qa/, plus qa/contact.jpg. Writes qa/qa.json and appends the result to job.md.
// Exits 1 when a technical check fails.
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";

const JOB = path.resolve(process.argv[2] || "");
const FILE = path.join(JOB, "final.mp4");
const plan = JSON.parse(fs.readFileSync(path.join(JOB, "beat_plan.json"), "utf8"));
const cue = JSON.parse(fs.readFileSync(path.join(JOB, "cue.wordbyword.json"), "utf8"));
const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", FILE]).toString());
const v = probe.streams.find((s) => s.codec_type === "video"), a = probe.streams.find((s) => s.codec_type === "audio");
const fps = v ? eval(v.r_frame_rate) : 0;
const vd = Number(v?.duration || probe.format.duration), ad = Number(a?.duration || 0);
const checks = {
  video_h264: v?.codec_name === "h264",
  size_1080x1920: v?.width === 1080 && v?.height === 1920,
  fps_30: Math.abs(fps - 30) < 0.01,
  audio_aac: a?.codec_name === "aac",
  audio_present: !!a,
  sample_rate: a ? Number(a.sample_rate) : 0,
  channels: a ? a.channels : 0,
  video_s: Math.round(vd * 100) / 100,
  audio_s: Math.round(ad * 100) / 100,
  cue_s: cue.duration,
  in_sync: Math.abs(vd - cue.duration) < 0.5 && Math.abs(ad - vd) < 0.5,
  size_mb: Math.round(Number(probe.format.size) / 1e5) / 10,
};
// the voice must not drop out: no silence over 1.2 s before the final hold after the punch
// (ffmpeg writes the silencedetect report to stderr)
const silLog = spawnSync("ffmpeg", ["-i", path.join(JOB, "assets", "voiceover.mp3"), "-af", "silencedetect=n=-45dB:d=1.2", "-f", "null", "-"], { encoding: "utf8" }).stderr || "";
const gaps = [...silLog.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1])).filter((t) => t < cue.duration - 1.6);
checks.voice_no_dropout = gaps.length === 0;
if (gaps.length) checks.voice_gaps_at = gaps;
const failed = ["video_h264", "size_1080x1920", "fps_30", "audio_aac", "audio_present", "in_sync", "voice_no_dropout"].filter((k) => !checks[k]);

// the eight places
const mid = (p) => (p.start + p.visual_end) / 2;
const pick = (label, p, t) => p && { label, beat: p.n, t: Math.max(0.03, Math.min(vd - 0.05, t ?? mid(p))) };
const densest = plan.filter((p) => !["cta", "gatekeep", "signal", "punch"].includes(p.role)).sort((x, y) => y.text.split(/\s+/).length - x.text.split(/\s+/).length)[0];
const shots = [
  pick("1 hook first frame", plan[0], 0.05),
  pick("2 densest caption", densest, densest.visual_end - 0.08),
  pick("3 first UI beat", plan.find((p) => p.ui), null),
  pick("4 reaction video cut", plan.find((p) => p.role === "escalation" && p.native) || plan.find((p) => p.role === "escalation"), null),
  pick("5 panic peak", plan.filter((p) => p.role === "escalation").at(-1), null),
  pick("6 app turn", plan.find((p) => p.role === "turn"), null),
  pick("7 payoff", plan.find((p) => p.role === "payoff" || p.role === "soft"), null),
  pick("8 punch", plan.find((p) => p.role === "punch" || p.role === "cta"), null),
  { label: "9 last frame", beat: plan.length, t: vd - 0.04 },
].filter(Boolean);
const QA = path.join(JOB, "qa");
fs.mkdirSync(QA, { recursive: true });
shots.forEach((s, i) => {
  s.file = `qa/${String(i + 1).padStart(2, "0")}.png`;
  execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", s.t.toFixed(3), "-i", FILE, "-frames:v", "1", path.join(JOB, s.file)]);
});
// contact sheet: 5 per row at 1/4 size
const inputs = shots.flatMap((s) => ["-i", path.join(JOB, s.file)]);
const cols = 5, rows = Math.ceil(shots.length / cols);
const layout = shots.map((_, i) => `${(i % cols) * 270}_${Math.floor(i / cols) * 480}`).join("|");
execFileSync("ffmpeg", ["-v", "error", "-y", ...inputs, "-filter_complex",
  `${shots.map((_, i) => `[${i}:v]scale=270:480[s${i}]`).join(";")};${shots.map((_, i) => `[s${i}]`).join("")}xstack=inputs=${shots.length}:layout=${layout}:fill=black`,
  "-frames:v", "1", path.join(QA, "contact.jpg")]);

// cover: frame 0 (the full hook over Kittie), the picture TikTok shows in the profile grid
execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", "0", "-i", FILE, "-frames:v", "1", "-q:v", "2", path.join(JOB, "cover.jpg")]);
fs.writeFileSync(path.join(QA, "qa.json"), JSON.stringify({ checks, failed, frames: shots }, null, 1));
fs.appendFileSync(path.join(JOB, "job.md"), `\n## QA\n\n- technical: ${failed.length ? `FAILED ${failed.join(", ")}` : "ok"} · ${checks.video_s}s video, ${checks.audio_s}s audio, ${checks.sample_rate} Hz ${checks.channels} ch, ${checks.size_mb} MB\n- frames: qa/contact.jpg (${shots.map((s) => s.label).join("; ")})\n`);
console.log(`qa: ${failed.length ? "FAILED " + failed.join(", ") : "ok"} · ${shots.length} frames · ${rows} rows`);
process.exit(failed.length ? 1 : 0);
