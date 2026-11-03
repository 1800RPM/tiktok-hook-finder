// Shorts tab: write a script from the scene library, edit it, then render a voiced and a silent
// cut with the shorts-animator skill on the server. The draft survives reloads in localStorage.
(() => {
    const $ = (id) => document.getElementById(id);
    const DRAFT_KEY = 'shorts-draft-v1';
    const MAX_SHOTS = 3;
    const MOODS = { storm: 'Storm', night: 'Night', dawn: 'Dawn', day: 'Day' };
    let setup = null;          // { topics, scenes, voices }
    let script = null;         // { title, lines: [{ say, scenes }], caption, hashtags }
    let pollTimer = null;

    const apiKey = () => (localStorage.getItem('TIKTOK_API_KEY') || localStorage.getItem('TIKTOK_API_PASSWORD') || '').trim();
    const withKey = (url) => (apiKey() ? `${url}${url.includes('?') ? '&' : '?'}key=${encodeURIComponent(apiKey())}` : url);
    const thumbUrl = (name) => withKey(`${API_BASE}/shorts/thumb?name=${encodeURIComponent(name)}`);
    const words = (s) => s.trim().split(/\s+/).filter(Boolean).length;

    async function api(pathname, options = {}) {
        const res = await fetch(`${API_BASE}${pathname}`, {
            ...options,
            headers: { 'Content-Type': 'application/json', ...getApiAuthHeaders(), ...(options.headers || {}) },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || `Request failed (${res.status}).`);
        return data;
    }

    function setStatus(text, error = false) {
        const el = $('shorts-status');
        el.textContent = text;
        el.classList.toggle('is-error', error);
    }

    function saveDraft() {
        try { localStorage.setItem(DRAFT_KEY, JSON.stringify(script)); } catch { /* storage full or blocked */ }
    }

    // ---- Script editor ----

    function sceneSelect(value, onChange) {
        const select = document.createElement('select');
        select.setAttribute('aria-label', 'Shot');
        for (const [mood, label] of Object.entries(MOODS)) {
            const group = document.createElement('optgroup');
            group.label = label;
            setup.scenes.filter((s) => s.mood === mood).forEach((s) => {
                const opt = new Option(s.name, s.name, false, s.name === value);
                opt.title = s.shows;
                group.append(opt);
            });
            select.append(group);
        }
        select.addEventListener('change', () => onChange(select.value));
        return select;
    }

    function renderLength() {
        const total = script.lines.reduce((n, ln) => n + words(ln.say), 0);
        const seconds = Math.round(total * 0.36 + script.lines.length * 0.35 + 1.4);
        $('shorts-length').textContent = `about ${seconds} s · ${total} words`;
    }

    function renderLines() {
        const list = $('shorts-lines');
        list.replaceChildren();
        script.lines.forEach((line, i) => {
            const li = document.createElement('li');
            li.className = 'shorts-line';

            const text = document.createElement('div');
            text.className = 'shorts-line-text';
            const area = document.createElement('textarea');
            area.rows = 2;
            area.value = line.say;
            area.setAttribute('aria-label', `Line ${i + 1}`);
            const meta = document.createElement('span');
            meta.className = 'shorts-line-meta';
            const updateMeta = () => {
                const n = words(area.value);
                meta.textContent = `${n} words${n > 12 ? ', long for one line' : ''}`;
                meta.classList.toggle('is-long', n > 12);
            };
            area.addEventListener('input', () => { line.say = area.value; updateMeta(); renderLength(); saveDraft(); });
            updateMeta();

            const shots = document.createElement('div');
            shots.className = 'shorts-shots';
            line.scenes.forEach((name, j) => {
                const shot = document.createElement('div');
                shot.className = 'shorts-shot';
                const img = document.createElement('img');
                img.src = thumbUrl(name);
                img.alt = setup.scenes.find((s) => s.name === name)?.shows || name;
                img.loading = 'lazy';
                shot.append(img, sceneSelect(name, (value) => { line.scenes[j] = value; saveDraft(); renderLines(); }));
                if (line.scenes.length > 1) {
                    const remove = document.createElement('button');
                    remove.type = 'button';
                    remove.className = 'shorts-shot-remove';
                    remove.textContent = '×';
                    remove.setAttribute('aria-label', 'Remove shot');
                    remove.addEventListener('click', () => { line.scenes.splice(j, 1); saveDraft(); renderLines(); });
                    shot.append(remove);
                }
                shots.append(shot);
            });
            if (line.scenes.length < MAX_SHOTS) {
                const add = document.createElement('button');
                add.type = 'button';
                add.className = 'shorts-shot-add';
                add.textContent = 'Add shot';
                add.addEventListener('click', () => { line.scenes.push(line.scenes[line.scenes.length - 1] || setup.scenes[0].name); saveDraft(); renderLines(); });
                shots.append(add);
            }
            text.append(area, meta);

            const removeLine = document.createElement('button');
            removeLine.type = 'button';
            removeLine.className = 'shorts-line-remove';
            removeLine.textContent = '×';
            removeLine.setAttribute('aria-label', `Remove line ${i + 1}`);
            removeLine.addEventListener('click', () => { script.lines.splice(i, 1); saveDraft(); renderLines(); });

            li.append(text, shots, removeLine);
            list.append(li);
        });
        renderLength();
    }

    function showScript() {
        $('shorts-editor').hidden = false;
        $('shorts-title').value = script.title;
        $('shorts-caption').value = script.caption || '';
        $('shorts-hashtags').value = (script.hashtags || []).join(' ');
        renderLines();
    }

    async function writeScript() {
        const button = $('shorts-write');
        button.disabled = true;
        setStatus('Writing the script… (about 30 seconds)');
        try {
            script = await api('/shorts/script', {
                method: 'POST',
                body: JSON.stringify({ topic: $('shorts-topic').value, notes: $('shorts-notes').value, model: $('shorts-model').value }),
            });
            saveDraft();
            showScript();
            setStatus('Script ready. Edit any line or shot, then render.');
        } catch (error) {
            setStatus(error.message, true);
        } finally {
            button.disabled = false;
        }
    }

    // ---- Rendering ----

    async function render() {
        const cuts = [$('shorts-cut-voiced').checked && 'voiced', $('shorts-cut-silent').checked && 'silent'].filter(Boolean);
        if (!cuts.length) return setStatus('Tick at least one cut.', true);
        script.title = $('shorts-title').value.trim();
        script.caption = $('shorts-caption').value.trim();
        script.hashtags = $('shorts-hashtags').value.split(/[\s,]+/).map((h) => h.replace(/^#/, '')).filter(Boolean);
        saveDraft();
        const button = $('shorts-render');
        button.disabled = true;
        try {
            await api('/shorts/render', { method: 'POST', body: JSON.stringify({ script, cuts, voice: $('shorts-voice').value }) });
            setStatus(`Rendering ${cuts.length === 2 ? 'both cuts' : 'the cut'}. Follow it under Rendered.`);
            await loadJobs();
        } catch (error) {
            setStatus(error.message, true);
        } finally {
            button.disabled = false;
        }
    }

    function cutView(job, name, label) {
        const cut = job.cuts[name];
        const box = document.createElement('div');
        box.className = 'shorts-cut';
        const title = document.createElement('span');
        title.textContent = label;
        box.append(title);
        if (cut.ready) {
            const src = withKey(`${API_BASE}/shorts/video?id=${encodeURIComponent(job.id)}&cut=${name}`);
            const video = document.createElement('video');
            video.src = src;
            video.controls = true;
            video.preload = 'metadata';
            video.playsInline = true;
            // Export = zip with this cut's MP4 and caption.txt; MP4 = the video alone.
            const actions = document.createElement('div');
            actions.className = 'shorts-cut-actions';
            const exportLink = document.createElement('a');
            exportLink.className = 'shorts-export';
            exportLink.href = withKey(`${API_BASE}/shorts/export?id=${encodeURIComponent(job.id)}&cut=${name}`);
            exportLink.textContent = 'Export';
            exportLink.title = 'Video and caption.txt as a zip';
            const mp4 = document.createElement('a');
            mp4.className = 'shorts-mp4';
            mp4.href = `${src}&download=1`;
            mp4.textContent = `MP4${cut.seconds ? ` · ${Math.round(cut.seconds)} s` : ''}`;
            actions.append(exportLink, mp4);
            box.append(video, actions);
        } else {
            const wait = document.createElement('div');
            wait.className = `shorts-cut-wait${cut.status === 'failed' ? ' is-error' : ''}`;
            wait.textContent = cut.status === 'failed' ? (cut.error || 'Render failed.') : cut.progress;
            box.append(wait);
        }
        return box;
    }

    let showHidden = false;
    let lastJobs = [];

    async function setHidden(job, hidden) {
        try {
            await api(`/shorts/jobs/${encodeURIComponent(job.id)}/hide`, { method: 'POST', body: JSON.stringify({ hidden }) });
            await loadJobs();
        } catch (error) {
            setStatus(error.message, true);
        }
    }

    function renderJobs(allJobs) {
        lastJobs = allJobs;
        const host = $('shorts-jobs');
        const hiddenCount = allJobs.filter((job) => job.hidden).length;
        const toggle = $('shorts-show-hidden');
        toggle.hidden = hiddenCount === 0;
        toggle.textContent = showHidden ? `Hide hidden (${hiddenCount})` : `Show hidden (${hiddenCount})`;
        toggle.setAttribute('aria-pressed', String(showHidden));
        const jobs = showHidden ? allJobs : allJobs.filter((job) => !job.hidden);
        if (!jobs.length) {
            host.innerHTML = `<p class="section-hint">${hiddenCount ? 'All rendered shorts are hidden.' : 'Nothing rendered yet.'}</p>`;
            return;
        }
        host.replaceChildren(...jobs.map((job) => {
            const card = document.createElement('article');
            card.className = `shorts-job${job.hidden ? ' is-hidden' : ''}`;
            const head = document.createElement('div');
            head.className = 'shorts-job-head';
            const name = document.createElement('span');
            name.textContent = job.title;
            const meta = document.createElement('div');
            meta.className = 'shorts-job-meta';
            const when = document.createElement('time');
            when.dateTime = job.createdAt;
            when.textContent = new Date(job.createdAt).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
            const hide = document.createElement('button');
            hide.type = 'button';
            hide.className = 'shorts-link-btn';
            hide.textContent = job.hidden ? 'Unhide' : 'Hide';
            hide.addEventListener('click', () => setHidden(job, !job.hidden));
            meta.append(when, hide);
            head.append(name, meta);
            const cuts = document.createElement('div');
            cuts.className = 'shorts-cuts';
            if (job.cuts.voiced) cuts.append(cutView(job, 'voiced', 'Voiced'));
            if (job.cuts.silent) cuts.append(cutView(job, 'silent', 'Silent'));
            card.append(head, cuts);
            const post = [job.caption, (job.hashtags || []).map((h) => `#${h}`).join(' ')].filter(Boolean).join('\n');
            if (post) {
                const caption = document.createElement('p');
                caption.className = 'shorts-job-caption';
                caption.textContent = post;
                const copy = document.createElement('button');
                copy.type = 'button';
                copy.className = 'btn ss-btn-quiet btn-sm';
                copy.textContent = 'Copy caption';
                copy.addEventListener('click', async () => {
                    await navigator.clipboard.writeText(post);
                    copy.textContent = 'Copied';
                    setTimeout(() => { copy.textContent = 'Copy caption'; }, 1500);
                });
                card.append(caption, copy);
            }
            return card;
        }));
    }

    let shownJobs = '';
    async function loadJobs() {
        clearTimeout(pollTimer);
        try {
            const { jobs } = await api('/shorts/jobs');
            // Only redraw when something changed, so a playing video is not reset by the poll.
            const signature = JSON.stringify(jobs);
            if (signature !== shownJobs) { shownJobs = signature; renderJobs(jobs); }
            const busy = jobs.some((job) => Object.values(job.cuts).some((c) => c.status === 'queued' || c.status === 'rendering'));
            if (busy) pollTimer = setTimeout(loadJobs, 2000);
        } catch (error) {
            setStatus(error.message, true);
        }
    }

    // ---- Setup ----

    async function init() {
        try {
            setup = await api('/shorts/setup');
        } catch (error) {
            setStatus(error.message, true);
            return;
        }
        const topic = $('shorts-topic');
        topic.replaceChildren(new Option('Own topic (describe it below)', ''), ...setup.topics.map((t) => new Option(t.title, t.id)));
        topic.value = setup.topics[0]?.id || '';
        $('shorts-voice').replaceChildren(...setup.voices.map((v) => new Option(v, v)));
        try {
            const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
            if (draft?.lines?.length) { script = draft; showScript(); }
        } catch { /* no draft */ }
        loadJobs();
    }

    let started = false;
    function open() {
        if (started) return;
        started = true;
        $('shorts-write').addEventListener('click', writeScript);
        $('shorts-render').addEventListener('click', render);
        $('shorts-show-hidden').addEventListener('click', () => { showHidden = !showHidden; renderJobs(lastJobs); });
        $('shorts-add-line').addEventListener('click', () => {
            script.lines.push({ say: '', scenes: [script.lines[script.lines.length - 1]?.scenes[0] || setup.scenes[0].name] });
            saveDraft();
            renderLines();
        });
        $('shorts-title').addEventListener('input', (e) => { script.title = e.target.value; saveDraft(); });
        init();
    }

    // Load lazily the first time the tab is opened.
    document.querySelectorAll('.service-btn[data-service="shorts"]').forEach((btn) => btn.addEventListener('click', open));
    if (document.body.dataset.service === 'shorts') open();
})();
