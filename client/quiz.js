// Quiz tab: Claude writes one "bpd edition" quiz (a partner or bestie quiz, or two truths and a lie),
// edit the questions, answers and the doodles' faces, then the server renders the silent quiz video
// with HyperFrames. The draft survives reloads in localStorage.
(() => {
    const $ = (id) => document.getElementById(id);
    const DRAFT_KEY = 'quiz-draft-v1';
    let faces = ['happy', 'hearts', 'side', 'shock', 'sleepy', 'smug'];
    let quiz = null;           // { angle, part, hook, sub, hookFaces, questions, end, caption, hashtags }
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
        const el = $('qz-status');
        el.textContent = text;
        el.classList.toggle('is-error', error);
    }

    function saveDraft() {
        try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ quiz })); } catch { /* storage full or blocked */ }
    }

    // Same schedule as the template (src/quiz.mjs): hook, five cards, the end card.
    const words = (s) => s.split(/\s+/).filter(Boolean).length;
    function seconds() {
        return Math.round(2.6 + 3.8 + quiz.questions.reduce((t, q) => t + Math.max(3.2, 0.6 + 0.25 * words(q.q) + 0.08 * words(q.a.join(' '))) + (q.lie != null ? 1.8 : 0), 0));
    }

    function renderLength() {
        const s = seconds();
        const el = $('qz-length');
        el.textContent = `about ${s} s`;
        el.classList.toggle('is-long', s > 40);
    }

    // ---- Editor ----

    function field(value, onInput, { max = 60, label, disabled = false }) {
        const el = document.createElement('input');
        el.value = value || '';
        el.maxLength = max;
        el.disabled = disabled;
        el.setAttribute('aria-label', label);
        el.addEventListener('input', () => { onInput(el.value); renderLength(); saveDraft(); });
        return el;
    }

    // [her, him] face pickers
    function facePair(pair, label) {
        const wrap = document.createElement('div');
        wrap.className = 'qz-faces';
        ['me', 'them'].forEach((who, k) => {
            const select = document.createElement('select');
            select.setAttribute('aria-label', `${label}: ${who}`);
            faces.forEach((f) => select.append(new Option(`${who} · ${f}`, f, false, pair[k] === f)));
            select.addEventListener('change', () => { pair[k] = select.value; saveDraft(); });
            wrap.append(select);
        });
        return wrap;
    }

    function questionCard(q, i) {
        const li = document.createElement('li');
        li.className = 'qz-q';
        const head = document.createElement('div');
        head.className = 'qz-q-head';
        const num = document.createElement('span');
        num.className = 'qz-num';
        num.textContent = String(i + 1);
        head.append(num, field(q.q, (v) => { q.q = v; }, { max: 66, label: `Question ${i + 1}`, disabled: q.lie != null }));
        const answers = document.createElement('ol');
        answers.className = 'qz-answers';
        q.a.forEach((a, k) => {
            const row = document.createElement('li');
            row.append(field(a, (v) => { q.a[k] = v; }, { max: 48, label: `Question ${i + 1} answer ${'ABCD'[k]}` }));
            if (q.lie != null) {
                const lie = document.createElement('label');
                lie.className = 'qz-lie';
                const radio = document.createElement('input');
                radio.type = 'radio';
                radio.name = `qz-lie-${i}`;
                radio.checked = q.lie === k;
                radio.addEventListener('change', () => { q.lie = k; saveDraft(); });
                lie.append(radio, 'lie');
                row.append(lie);
            }
            answers.append(row);
        });
        li.append(head, answers, facePair(q.faces, `Question ${i + 1} faces`));
        return li;
    }

    function showQuiz() {
        $('qz-editor').hidden = false;
        $('qz-hook').textContent = `${quiz.hook} · ${quiz.sub}`;
        $('qz-hook-faces').replaceChildren(facePair(quiz.hookFaces, 'Hook faces'));
        $('qz-questions').replaceChildren(...quiz.questions.map(questionCard));
        $('qz-end').value = quiz.end.line;
        $('qz-end-faces').replaceChildren(facePair(quiz.end.faces, 'End faces'));
        $('qz-caption').value = quiz.caption || '';
        $('qz-hashtags').value = (quiz.hashtags || []).join(' ');
        renderLength();
    }

    async function writeQuiz() {
        const button = $('qz-write');
        button.disabled = true;
        setStatus('Writing the quiz… (about 30 seconds)');
        try {
            quiz = await api('/quiz/write', { method: 'POST', body: JSON.stringify({ angle: $('qz-angle').value, notes: $('qz-notes').value, model: $('qz-model').value }) });
            saveDraft();
            showQuiz();
            setStatus('Quiz ready. Edit any line or face, then render.');
        } catch (error) {
            setStatus(error.message, true);
        } finally {
            button.disabled = false;
        }
    }

    // ---- Rendering ----

    async function render() {
        quiz.end.line = $('qz-end').value.trim();
        quiz.caption = $('qz-caption').value.trim();
        quiz.hashtags = $('qz-hashtags').value.split(/[\s,]+/).map((h) => h.replace(/^#/, '')).filter(Boolean);
        saveDraft();
        const button = $('qz-render');
        button.disabled = true;
        try {
            await api('/quiz/render', { method: 'POST', body: JSON.stringify({ quiz }) });
            setStatus('Rendering. It takes about 1 to 2 minutes; follow it under Rendered.');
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
            await api(`/quiz/jobs/${encodeURIComponent(job.id)}/hide`, { method: 'POST', body: JSON.stringify({ hidden }) });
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
            const src = withKey(`${API_BASE}/quiz/video?id=${encodeURIComponent(job.id)}`);
            const video = document.createElement('video');
            video.src = src;
            video.controls = true;
            video.preload = 'metadata';
            video.playsInline = true;
            const actions = document.createElement('div');
            actions.className = 'shorts-cut-actions';
            const exportLink = document.createElement('a');
            exportLink.className = 'shorts-export';
            exportLink.href = withKey(`${API_BASE}/quiz/export?id=${encodeURIComponent(job.id)}`);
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
        const host = $('qz-jobs');
        const hiddenCount = allJobs.filter((job) => job.hidden).length;
        const toggle = $('qz-show-hidden');
        toggle.hidden = hiddenCount === 0;
        toggle.textContent = showHidden ? `Hide hidden (${hiddenCount})` : `Show hidden (${hiddenCount})`;
        toggle.setAttribute('aria-pressed', String(showHidden));
        const jobs = showHidden ? allJobs : allJobs.filter((job) => !job.hidden);
        if (!jobs.length) {
            host.innerHTML = `<p class="section-hint">${hiddenCount ? 'All rendered quizzes are hidden.' : 'Nothing rendered yet.'}</p>`;
            return;
        }
        host.replaceChildren(...jobs.map(jobCard));
    }

    let shownJobs = '';
    async function loadJobs() {
        clearTimeout(pollTimer);
        try {
            const { jobs } = await api('/quiz/jobs');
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
            const setup = await api('/quiz/setup');
            faces = setup.faces;
            const select = $('qz-angle');
            select.replaceChildren(new Option('Random angle', '', true, true), ...setup.angles.map((a) => new Option(a.label, a.id)));
        } catch (error) {
            setStatus(error.message, true);
        }
        try {
            const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
            if (draft?.quiz?.questions?.length) { quiz = draft.quiz; showQuiz(); }
        } catch { /* no draft */ }
        loadJobs();
    }

    let started = false;
    function open() {
        if (started) return;
        started = true;
        $('qz-write').addEventListener('click', writeQuiz);
        $('qz-render').addEventListener('click', render);
        $('qz-end').addEventListener('input', () => { if (quiz) { quiz.end.line = $('qz-end').value; saveDraft(); } });
        $('qz-show-hidden').addEventListener('click', () => { showHidden = !showHidden; renderJobs(lastJobs); });
        init();
    }

    // Load lazily the first time the tab is opened.
    document.querySelectorAll('.service-btn[data-service="quiz"]').forEach((btn) => btn.addEventListener('click', open));
    if (document.body.dataset.service === 'quiz') open();
})();
