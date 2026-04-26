(function () {
    'use strict';

    // XWRT global is injected by overview.htm before this script loads:
    //   { base: '/cgi-bin/luci/admin/services/xwrt', token: '<session-token>' }
    var base  = XWRT.base;
    var token = XWRT.token;

    // ── Helpers ────────────────────────────────────────────────────────────

    function postAction(action, extra) {
        var fd = new FormData();
        fd.append('token',  token);
        fd.append('action', action);
        if (extra) {
            Object.keys(extra).forEach(function (k) { fd.append(k, extra[k]); });
        }
        return fetch(base + '/action', { method: 'POST', body: fd })
            .then(function (r) { return r.json(); });
    }

    function showOutput(text) {
        var box = document.getElementById('output-box');
        if (!box) return;
        if (text) {
            box.textContent = text;
            box.style.display = '';
        } else {
            box.style.display = 'none';
        }
    }

    function setText(id, val) {
        var el = document.getElementById(id);
        if (el) el.textContent = val || '—';
    }

    function setHtml(id, html) {
        var el = document.getElementById(id);
        if (el) el.innerHTML = html;
    }

    // ── Status polling ─────────────────────────────────────────────────────

    function applyStatus(d) {
        // Running badge
        var badge = document.getElementById('st-running');
        if (badge) {
            if (d.running) {
                badge.textContent = 'Running';
                badge.className   = 'badge badge-ok';
            } else {
                badge.textContent = 'Stopped';
                badge.className   = 'badge badge-stopped';
            }
        }

        setText('st-pid',        d.pid || '—');
        setText('st-mode',       d.mode ? d.mode.toUpperCase() : '—');
        setText('st-mihomo-ver', d.mihomo_version ? ('v' + d.mihomo_version) : '—');
        setText('st-xwrt-ver',   d.xwrt_version   ? ('v' + d.xwrt_version)   : '—');

        // Sync mode radio only if user hasn't manually changed it
        if (d.mode && !window._xwrtModeDirty) {
            var radio = document.getElementById('mode-' + d.mode);
            if (radio) radio.checked = true;
        }

        // Subscription URL → pre-fill input if user hasn't started typing
        var subInput = document.getElementById('sub-url-input');
        if (subInput && d.sub_url && !subInput._dirty) subInput.value = d.sub_url;

        // Mihomo UI link
        if (d.lan_ip) {
            var link = document.getElementById('mihomo-ui-link');
            if (link) {
                link.href = 'http://' + d.lan_ip + ':9090/ui';
                link.style.opacity = '';
                link.style.pointerEvents = '';
            }
        }
    }

    function poll() {
        fetch(base + '/status')
            .then(function (r) { return r.json(); })
            .then(applyStatus)
            .catch(function () {});
    }

    // ── Button wiring ──────────────────────────────────────────────────────

    function bindSimple(id, action) {
        var btn = document.getElementById(id);
        if (!btn) return;
        btn.addEventListener('click', function () {
            btn.disabled = true;
            showOutput('');
            postAction(action)
                .then(function (d) {
                    showOutput(d.result || '');
                    poll();
                })
                .catch(function (e) { showOutput('Error: ' + e); })
                .then(function () { btn.disabled = false; });
        });
    }

    function initButtons() {
        bindSimple('btn-start',        'start');
        bindSimple('btn-stop',         'stop');
        bindSimple('btn-restart',      'restart');
        bindSimple('btn-update-sub',   'update-sub');
        bindSimple('btn-update-rules', 'update-rules');
        bindSimple('btn-update-bin',   'update-bin');

        // Mark mode dirty when user changes radio
        ['mode-vpn', 'mode-direct'].forEach(function (id) {
            var r = document.getElementById(id);
            if (r) r.addEventListener('change', function () { window._xwrtModeDirty = true; });
        });

        // Mode apply
        var btnMode = document.getElementById('btn-apply-mode');
        if (btnMode) {
            btnMode.addEventListener('click', function () {
                var sel = document.querySelector('input[name="xwrt-mode"]:checked');
                if (!sel) { showOutput('Select a mode first.'); return; }
                btnMode.disabled = true;
                showOutput('');
                postAction('mode', { mode: sel.value })
                    .then(function (d) {
                        showOutput(d.result || '');
                        window._xwrtModeDirty = false;
                        poll();
                    })
                    .catch(function (e) { showOutput('Error: ' + e); })
                    .then(function () { btnMode.disabled = false; });
            });
        }

        // Mark input dirty when user edits, so poll won't overwrite it
        var subInput = document.getElementById('sub-url-input');
        if (subInput) {
            subInput.addEventListener('input', function () { subInput._dirty = true; });
        }

        // Subscription set
        var btnSub = document.getElementById('btn-sub-set');
        if (btnSub) {
            btnSub.addEventListener('click', function () {
                var inp = document.getElementById('sub-url-input');
                var url = (inp || {}).value || '';
                if (!url) { showOutput('Enter a subscription URL.'); return; }
                btnSub.disabled = true;
                showOutput('');
                postAction('sub', { url: url })
                    .then(function (d) {
                        showOutput(d.result || '');
                        if (inp) inp._dirty = false;
                        poll();
                    })
                    .catch(function (e) { showOutput('Error: ' + e); })
                    .then(function () { btnSub.disabled = false; });
            });
        }
    }

    // ── Init ───────────────────────────────────────────────────────────────

    function init() {
        initButtons();
        poll();
        setInterval(poll, 3000);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
