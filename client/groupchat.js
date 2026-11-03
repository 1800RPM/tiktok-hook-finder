// Group chat tab: one share-safe topic (random BPD or DBT), Claude writes the "BPD group chat"
// messages, edit them, then the server renders the silent chat video with HyperFrames.
// The draft survives reloads in localStorage.
(() => {
    const $ = (id) => document.getElementById(id);
    const DRAFT_KEY = 'groupchat-draft-v1';
    const REACTS = { '': 'No tapback', haha: 'HA', heart: 'Heart', bang: '!!' };
    let clips = [];
    let script = null;         // { topic, kind, clock, members, messages, caption, hashtags }
    let pollTimer = null;

    const apiKey = () => (localStorage.getItem('TIKTOK_API_KEY') || localStorage.getItem('TIKTOK_API_PASSWORD') || '').trim();
    const withKey = (url) => (apiKey() ? `${url}${url.includes('?') ? '&' : '?'}key=${encodeURIComponent(apiKey())}` : url);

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
        const el = $('gc-status');
        el.textContent = text;
        el.classList.toggle('is-error', error);
    }

    function saveDraft() {
        try {
            localStorage.setItem(DRAFT_KEY, JSON.stringify({ script, topic: $('gc-topic').value, kind: $('gc-topic').dataset.kind || '' }));
        } catch { /* storage full or blocked */ }
    }

    // Same reading-speed schedule as the template, plus the fixed DBT-Mind card at the end.
    function seconds() {
        let t = 0.35;
        script.messages.forEach((m, i) => {
            const len = (m.text || m.card?.line || m.caption || '').length;
            if (m.system) t += 1.0;
            else if (m.unsent) t += m.unsent + 1.1;
            else if (m.from === 'me' && i === 0) t = 0.9 + len * 0.03;
            else if (m.from === 'me') { const d = Math.min(1.5, Math.max(0.45, len / 26)); t += d + 0.38 + len * 0.027; }
            else t += (m.media ? 0.5 : Math.min(0.85, 0.45 + len * 0.008)) + (m.media ? 1.7 : m.card ? 2.4 : 0.34 + len * 0.034);
        });
        return Math.round(t + 1.6 + 8.3);
    }

    function renderLength() {
        const s = seconds();
        const el = $('gc-length');
        el.textContent = `about ${s} s · ${script.messages.length} messages`;
        el.classList.toggle('is-long', s > 72);
    }

    // ---- Script editor ----

    const nameOf = (key) => (key === 'me' ? 'me' : script.members[key]?.name || key);

    function field(value, onInput, { rows = 1, max = 90, label }) {
        const el = rows > 1 ? document.createElement('textarea') : document.createElement('input');
        if (rows > 1) el.rows = rows;
        el.value = value || '';
        el.maxLength = max;
        el.setAttribute('aria-label', label);
        el.addEventListener('input', () => { onInput(el.value); renderLength(); saveDraft(); });
        return el;
    }

    function messageRow(m, i) {
        const li = document.createElement('li');
        const who = m.system ? 'system' : m.from === 'me' ? 'me' : script.members[m.from]?.joins ? 'joiner' : 'part';
        li.className = `gc-msg gc-msg-${who}`;

        const label = document.createElement('span');
        label.className = 'gc-msg-who';
        label.textContent = m.system ? 'system' : nameOf(m.from);

        const body = document.createElement('div');
        body.className = 'gc-msg-body';
        if (m.system) {
            body.append(field(m.system, (v) => { m.system = v; }, { label: `Message ${i + 1}`, max: 60 }));
            if (m.join) body.querySelector('input').disabled = true;
        } else if (m.unsent) {
            const note = document.createElement('span');
            note.className = 'gc-msg-note';
            note.textContent = `${nameOf(m.from)} unsent a message`;
            body.append(note);
        } else if (m.card) {
            body.append(
                field(m.card.title, (v) => { m.card.title = v; }, { label: 'Card title', max: 40 }),
                field(m.card.line, (v) => { m.card.line = v; }, { label: 'Card line (cause → effect)', max: 60 }),
            );
        } else if (m.media) {
            const select = document.createElement('select');
            select.setAttribute('aria-label', 'Clip');
            (clips.includes(m.media) ? clips : [m.media, ...clips]).forEach((c) => select.append(new Option(c, c, false, c === m.media)));
            select.addEventListener('change', () => { m.media = select.value; saveDraft(); });
            body.append(select, field(m.caption, (v) => { m.caption = v; }, { label: 'Clip caption', max: 24 }));
        } else {
            body.append(field(m.text, (v) => { m.text = v; }, { rows: 2, label: `Message ${i + 1}` }));
            if (m.from !== 'me') {
                const react = document.createElement('select');
                react.setAttribute('aria-label', 'Tapback');
                Object.entries(REACTS).forEach(([v, l]) => react.append(new Option(l, v, false, (m.react || '') === v)));
                react.addEventListener('change', () => { if (react.value) m.react = react.value; else delete m.react; saveDraft(); });
                body.append(react);
            }
        }

        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'shorts-line-remove';
        remove.textContent = '×';
        remove.setAttribute('aria-label', `Remove message ${i + 1}`);
        remove.disabled = i === 0 || !!m.join || !!m.card;
        remove.addEventListener('click', () => { script.messages.splice(i, 1); saveDraft(); renderMessages(); });

        li.append(label, body, remove);
        return li;
    }

    function renderMessages() {
        $('gc-messages').replaceChildren(...script.messages.map(messageRow));
        renderLength();
    }

    function showScript() {
        $('gc-editor').hidden = false;
        $('gc-caption').value = script.caption || '';
        $('gc-hashtags').value = (script.hashtags || []).join(' ');
        $('gc-cast').textContent = Object.values(script.members).map((m) => m.name + (m.joins ? ' (joins)' : '')).join(' · ');
        renderMessages();
    }

    async function newTopic() {
        const button = $('gc-new-topic');
        button.disabled = true;
        setStatus('Finding a topic… (about 10 seconds)');
        try {
            const { topic, kind } = await api('/groupchat/topic', { method: 'POST', body: JSON.stringify({ kind: $('gc-kind').value, model: $('gc-model').value }) });
            $('gc-topic').value = topic;
            $('gc-topic').dataset.kind = kind;
            saveDraft();
            setStatus(`${kind === 'dbt' ? 'DBT skill' : 'BPD daily life'} topic ready. Edit it if you like, then write the chat.`);
        } catch (error) {
            setStatus(error.message, true);
        } finally {
            button.disabled = false;
        }
    }

    async function writeScript() {
        const topic = $('gc-topic').value.trim();
        if (!topic) return setStatus('Find or type a topic first.', true);
        const button = $('gc-write');
        button.disabled = true;
        setStatus('Writing the chat… (about 40 seconds)');
        try {
            script = await api('/groupchat/script', {
                method: 'POST',
                body: JSON.stringify({ topic, kind: $('gc-topic').dataset.kind || '', notes: $('gc-notes').value, model: $('gc-model').value }),
            });
            saveDraft();
            showScript();
            setStatus('Chat ready. Edit any message, then render.');
        } catch (error) {
            setStatus(error.message, true);
        } finally {
            button.disabled = false;
        }
    }

    // ---- Rendering ----

    async function render() {
        script.caption = $('gc-caption').value.trim();
        script.hashtags = $('gc-hashtags').value.split(/[\s,]+/).map((h) => h.replace(/^#/, '')).filter(Boolean);
        saveDraft();
        const button = $('gc-render');
        button.disabled = true;
        try {
            await api('/groupchat/render', { method: 'POST', body: JSON.stringify({ script }) });
            setStatus('Rendering. It takes about 4 minutes; follow it under Rendered.');
            await loadJobs();
        } catch (error) {
            setStatus(error.message, true);
        } finally {
            button.disabled = false;
        }
    }

    let showHidden = false;
    let lastJobs = [];

    async function setHidden(job, hidden) {
        try {
            await api(`/groupchat/jobs/${encodeURIComponent(job.id)}/hide`, { method: 'POST', body: JSON.stringify({ hidden }) });
            await loadJobs();
        } catch (error) {
            setStatus(error.message, true);
        }
    }

    function jobCard(job) {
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

        const box = document.createElement('div');
        box.className = 'shorts-cut gc-cut';
        if (job.ready) {
            const src = withKey(`${API_BASE}/groupchat/video?id=${encodeURIComponent(job.id)}`);
            const video = document.createElement('video');
            video.src = src;
            video.controls = true;
            video.preload = 'metadata';
            video.playsInline = true;
            const actions = document.createElement('div');
            actions.className = 'shorts-cut-actions';
            const exportLink = document.createElement('a');
            exportLink.className = 'shorts-export';
            exportLink.href = withKey(`${API_BASE}/groupchat/export?id=${encodeURIComponent(job.id)}`);
            exportLink.textContent = 'Export';
            exportLink.title = 'Video and caption.txt as a zip';
            const mp4 = document.createElement('a');
            mp4.className = 'shorts-mp4';
            mp4.href = `${src}&download=1`;
            mp4.textContent = `MP4${job.seconds ? ` · ${Math.round(job.seconds)} s` : ''}`;
            actions.append(exportLink, mp4);
            box.append(video, actions);
        } else {
            const wait = document.createElement('div');
            wait.className = `shorts-cut-wait${job.status === 'failed' ? ' is-error' : ''}`;
            wait.textContent = job.status === 'failed' ? (job.error || 'Render failed.') : job.progress;
            box.append(wait);
        }
        card.append(head, box);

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
    }

    function renderJobs(allJobs) {
        lastJobs = allJobs;
        const host = $('gc-jobs');
        const hiddenCount = allJobs.filter((job) => job.hidden).length;
        const toggle = $('gc-show-hidden');
        toggle.hidden = hiddenCount === 0;
        toggle.textContent = showHidden ? `Hide hidden (${hiddenCount})` : `Show hidden (${hiddenCount})`;
        toggle.setAttribute('aria-pressed', String(showHidden));
        const jobs = showHidden ? allJobs : allJobs.filter((job) => !job.hidden);
        if (!jobs.length) {
            host.innerHTML = `<p class="section-hint">${hiddenCount ? 'All rendered chats are hidden.' : 'Nothing rendered yet.'}</p>`;
            return;
        }
        host.replaceChildren(...jobs.map(jobCard));
    }

    let shownJobs = '';
    async function loadJobs() {
        clearTimeout(pollTimer);
        try {
            const { jobs } = await api('/groupchat/jobs');
            // Only redraw when something changed, so a playing video is not reset by the poll.
            const signature = JSON.stringify(jobs);
            if (signature !== shownJobs) { shownJobs = signature; renderJobs(jobs); }
            if (jobs.some((job) => job.status === 'queued' || job.status === 'rendering')) pollTimer = setTimeout(loadJobs, 3000);
        } catch (error) {
            setStatus(error.message, true);
        }
    }

    // ---- Setup ----

    async function init() {
        try {
            ({ clips } = await api('/groupchat/setup'));
        } catch (error) {
            setStatus(error.message, true);
        }
        try {
            const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
            if (draft?.topic) { $('gc-topic').value = draft.topic; $('gc-topic').dataset.kind = draft.kind || ''; }
            if (draft?.script?.messages?.length) { script = draft.script; showScript(); }
        } catch { /* no draft */ }
        loadJobs();
    }

    let started = false;
    function open() {
        if (started) return;
        started = true;
        $('gc-new-topic').addEventListener('click', newTopic);
        $('gc-write').addEventListener('click', writeScript);
        $('gc-render').addEventListener('click', render);
        // A typed topic decides its own kind from whether it says DBT.
        $('gc-topic').addEventListener('input', (e) => { e.target.dataset.kind = ''; saveDraft(); });
        $('gc-show-hidden').addEventListener('click', () => { showHidden = !showHidden; renderJobs(lastJobs); });
        init();
    }

    // Load lazily the first time the tab is opened.
    document.querySelectorAll('.service-btn[data-service="groupchat"]').forEach((btn) => btn.addEventListener('click', open));
    if (document.body.dataset.service === 'groupchat') open();
})();
