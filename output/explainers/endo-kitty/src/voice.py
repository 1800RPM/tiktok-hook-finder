"""Voiceover first (framework part B): speak the approved script, align every word, write the cue sheet.

  python src/voice.py <job-dir>

Reads  <job>/approved_script.json  { "provider", "voice", ..., "beats": [ { "text", "role", "delivery" } ] }
Writes <job>/assets/voiceover.mp3, <job>/voiceover.settings.json, <job>/cue.wordbyword.json

Every line is cut right after its last word and followed by a pause chosen by its role (a clear breath
after the hook and the format signal, a long hold after the punch), so line boundaries are audible
without writing pauses into the script or captions.

Providers:
  edge        Microsoft neural voices via edge-tts (free, for tests), one request per line.
  elevenlabs  ELEVENLABS_API_KEY, /v1/text-to-speech/<voice>/with-timestamps. The WHOLE script is spoken in
              one request, so the voice keeps the story's arc and stresses words in context (line by line
              it sounded flat). A line's optional "delivery" becomes an audio tag in front of it ("[sarcastic]",
              eleven_v3/v4 only); tags go to the voice, never into the captions, and are skipped in alignment.
              The lines are then cut out of the one take by their word timings.
Alignment: every script token must match a spoken word (punctuation and case ignored). A token that
does not match is "fuzzy" and the script exits with an error: a fuzzy token blocks the render.
"""
import asyncio, base64, json, os, re, subprocess, sys, tempfile, urllib.request

JOB = sys.argv[1]
S = json.load(open(os.path.join(JOB, "approved_script.json"), encoding="utf-8"))
PROVIDER = S.get("provider", "edge")
TAIL = 0.08
GAP = {"hook": 0.16, "signal": 0.34, "turn": 0.24, "payoff": 0.1, "punch": 0.8, "soft": 0.24, "gatekeep": 0.28, "cta": 0.7}
DEFAULT_GAP = 0.07
TAGGED = {"eleven_v3", "eleven_v3_conversational", "eleven_v4", "eleven_v4_turbo"}
norm = lambda s: re.sub(r"[^\wäöüß]", "", s.lower())

def ffprobe_dur(path):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], capture_output=True, text=True, check=True).stdout.strip())

async def speak_edge(text, path):
    import edge_tts
    words = []
    comm = edge_tts.Communicate(text, S.get("voice", "de-DE-KatjaNeural"), rate=S.get("rate", "+6%"), boundary="WordBoundary")
    with open(path, "wb") as f:
        async for ch in comm.stream():
            if ch["type"] == "audio": f.write(ch["data"])
            elif ch["type"] == "WordBoundary": words.append({"w": ch["text"], "t": ch["offset"] / 1e7, "e": (ch["offset"] + ch["duration"]) / 1e7})
    return words

def speak_eleven(text, path):
    key = os.environ.get("ELEVENLABS_API_KEY")
    if not key: raise SystemExit("ELEVENLABS_API_KEY is not set")
    body = json.dumps({"text": text, "model_id": S.get("model", "eleven_v4"),
                       "voice_settings": S.get("voice_settings", {"stability": 0.3, "similarity_boost": 0.5, "style": 1.0, "speed": 1.0})}).encode()
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{S['voice']}/with-timestamps", data=body,
                                 headers={"xi-api-key": key, "Content-Type": "application/json", "Accept": "application/json"})
    r = json.load(urllib.request.urlopen(req, timeout=240))
    open(path, "wb").write(base64.b64decode(r["audio_base64"]))
    al = r["alignment"]
    words, cur, inside = [], None, False
    for c, a, b in zip(al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]):
        if c == "[": inside = True
        if inside:  # an audio tag: spoken direction, not a word
            if c == "]": inside = False
            continue
        if c.isspace():
            if cur: words.append(cur); cur = None
        elif cur: cur["w"] += c; cur["e"] = b
        else: cur = {"w": c, "t": a, "e": b}
    if cur: words.append(cur)
    return words

def align(tokens, spoken):
    """Match script tokens to spoken words; spoken words may be split ("Endo-Flare" -> "Endo", "Flare").
    Returns the aligned tokens and how many spoken words they used."""
    out, j = [], 0
    for tok in tokens:
        want, got, start, end, k = norm(tok), "", None, None, j
        while k < len(spoken) and len(got) < len(want):
            got += norm(spoken[k]["w"])
            start = spoken[j]["t"] if start is None else start
            end = spoken[k]["e"]
            k += 1
        ok = got == want and start is not None
        out.append({"token": tok, "start": start, "end": end, "fuzzy": not ok})
        if ok: j = k
    return out, j

async def main():
    tmp = tempfile.mkdtemp()
    beats = S["beats"]
    segs = []  # per line: (source file, aligned tokens, cut_from, cut_to)
    if PROVIDER == "edge":
        paths = [os.path.join(tmp, f"b{i}.mp3") for i in range(len(beats))]
        spoken = await asyncio.gather(*[speak_edge(b["text"], p) for b, p in zip(beats, paths)])
        for i, (b, words, mp3) in enumerate(zip(beats, spoken, paths)):
            if not words: raise SystemExit(f"line {i + 1} produced no audio words")
            aligned, _ = align(b["text"].split(), words)
            segs.append((mp3, aligned, max(0.0, words[0]["t"] - 0.03), words[-1]["e"] + TAIL))
    elif PROVIDER == "elevenlabs":
        tags = S.get("model", "eleven_v4") in TAGGED
        text = "\n".join((f"[{b['delivery']}] " if tags and b.get("delivery") else "") + b["text"] for b in beats)
        take = os.path.join(tmp, "take.mp3")
        words = speak_eleven(text, take)
        lines, j = [], 0
        for b in beats:
            aligned, used = align(b["text"].split(), words[j:])
            lines.append(aligned)
            j += used
        for i, aligned in enumerate(lines):
            ok = [a for a in aligned if not a["fuzzy"]]
            if not ok: raise SystemExit(f"line {i + 1} could not be found in the take")
            prev_end = next((a["end"] for a in reversed(lines[i - 1]) if not a["fuzzy"]), 0.0) if i else 0.0
            next_start = next((a["start"] for a in lines[i + 1] if not a["fuzzy"]), None) if i + 1 < len(lines) else None
            cut_from = max(prev_end, ok[0]["start"] - 0.03)
            cut_to = ok[-1]["end"] + TAIL if next_start is None else min(ok[-1]["end"] + TAIL, next_start - 0.01)
            segs.append((take, aligned, cut_from, cut_to))
    else: raise SystemExit(f"unknown provider {PROVIDER}")

    cue, parts, t, fuzzy = [], [], 0.0, []
    for i, (b, (src, aligned, cut_from, cut_to)) in enumerate(zip(beats, segs)):
        fuzzy += [f"line {i + 1}: '{a['token']}'" for a in aligned if a["fuzzy"]]
        gap = GAP.get(b.get("role"), DEFAULT_GAP)
        wav = os.path.join(tmp, f"s{i}.wav")
        # trim first and restart the clock at 0, so the fades sit on the line itself (with a one-take source
        # the fades used to land on the take's own timeline and silenced every line after the first)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src,
                        "-af", f"atrim=start={cut_from:.3f}:end={cut_to:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.01,afade=t=out:st={max(0, cut_to - cut_from - 0.03):.3f}:d=0.03,apad=pad_dur={gap}",
                        "-ar", "44100", "-ac", "1", wav], check=True)
        dur = ffprobe_dur(wav)  # the real length, so line starts never drift from the audio
        cue.append({"n": i + 1, "text": b["text"], "role": b.get("role", ""), "delivery": b.get("delivery"), "start": round(t, 3),
                    "spoken_end": round(t + cut_to - cut_from, 3),
                    "words": [{"token": a["token"], "start": round(t + (a["start"] or cut_from) - cut_from, 3), "end": round(t + (a["end"] or cut_from) - cut_from, 3), **({"fuzzy": True} if a["fuzzy"] else {})} for a in aligned]})
        parts.append(wav)
        t += dur
    # visual_end = next line's start; the last line runs to the end of the audio (framework part 7)
    for k, c in enumerate(cue): c["visual_end"] = cue[k + 1]["start"] if k + 1 < len(cue) else round(t, 3)
    lst = os.path.join(tmp, "list.txt")
    open(lst, "w", encoding="utf-8").write("".join(f"file '{p}'\n" for p in parts))
    joined = os.path.join(tmp, "joined.wav")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-c:a", "pcm_s16le", joined], check=True)
    os.makedirs(os.path.join(JOB, "assets"), exist_ok=True)
    out = os.path.join(JOB, "assets", "voiceover.mp3")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", joined, "-af", "loudnorm=I=-15:TP=-1.5:LRA=9", "-ar", "44100", "-c:a", "libmp3lame", "-b:a", "192k", out], check=True)
    total = ffprobe_dur(out)
    json.dump({"beats": cue, "duration": round(total, 3), "fuzzy": len(fuzzy)}, open(os.path.join(JOB, "cue.wordbyword.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    settings = {k: v for k, v in S.items() if k != "beats"}
    settings.update({"gaps": GAP, "default_gap": DEFAULT_GAP, "tail": TAIL, "duration": round(total, 3), "beats": len(beats),
                     "one_take": PROVIDER == "elevenlabs", "deliveries": [b.get("delivery") for b in beats]})
    json.dump(settings, open(os.path.join(JOB, "voiceover.settings.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    if fuzzy:
        raise SystemExit(f"alignment: {len(fuzzy)} fuzzy token(s), render blocked: {', '.join(fuzzy[:8])}")
    print(f"voice: {PROVIDER}, {len(beats)} beats, {total:.1f}s, fuzzy 0")

asyncio.run(main())
