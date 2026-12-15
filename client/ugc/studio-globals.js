// Globals the old studio modules (client/studio/*.js) expect from app.js.
// On /ugc.html the dev server proxies /api, so a relative base works on
// localhost and through the tunnel alike.
const API_BASE = '/api';

function getApiAuthHeaders() {
    const fromStorage = localStorage.getItem('TIKTOK_API_KEY') || localStorage.getItem('TIKTOK_API_PASSWORD');
    const fromWindow = window.__API_KEY__ || window.__API_PASSWORD__;
    const apiKey = (fromStorage || fromWindow || '').trim();
    if (!apiKey) return {};
    return {
        'X-API-Key': apiKey,
        'Authorization': `Bearer ${apiKey}`
    };
}

// View switcher: #board (pipeline) vs #tools (old studio). Hash-routed so
// links like /ugc.html#tools work and back/forward behaves.
(() => {
    const apply = () => {
        // The old studio routes internally via #studio/<section>, so any
        // #studio… hash also belongs to the tools view.
        const tools = /^#(tools|studio)/.test(location.hash);
        document.getElementById('view-board').hidden = tools;
        document.getElementById('view-tools').hidden = !tools;
        document.querySelectorAll('.up-topbar [data-view]').forEach((b) => {
            b.classList.toggle('is-active', (b.dataset.view === 'tools') === tools);
        });
    };
    window.addEventListener('hashchange', apply);
    document.addEventListener('DOMContentLoaded', apply);
})();
