'use strict';
'require view';
'require rpc';
'require poll';

var css = '\
.xwrt-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:.75em;margin-bottom:1.5em}\
.xwrt-card{border:1px solid rgba(128,128,128,.25);border-radius:4px;padding:.75em 1em}\
.xwrt-card-label{font-size:.8em;opacity:.6;margin-bottom:.25em;text-transform:uppercase;letter-spacing:.04em}\
.xwrt-card-value{font-size:1.05em;font-weight:bold}\
.xwrt-card-value.small{font-size:.88em;font-weight:normal;line-height:1.6}\
.badge{display:inline-block;padding:.15em .6em;border-radius:3px;font-size:.9em;font-weight:bold}\
.badge-ok{background:#1a6b2e;color:#7dda8a}\
.badge-stopped{background:#6b1a1a;color:#da7d7d}\
.xwrt-tab-header{display:inline-block;padding:.4em 1.1em;border:1px solid rgba(128,128,128,.25);border-bottom:none;border-radius:4px 4px 0 0;font-size:.92em;font-weight:bold;margin-bottom:-1px}\
.xwrt-tab-body{border:1px solid rgba(128,128,128,.25);border-radius:0 4px 4px 4px;padding:1em;margin-bottom:1.2em}\
.btn-row{display:flex;gap:.5em;flex-wrap:wrap}\
.sub-row{display:flex;gap:.5em;align-items:center;margin-bottom:.6em}\
.sub-row input{flex:1;min-width:0}\
.mode-row{display:flex;align-items:center;gap:1.2em;flex-wrap:wrap;margin-top:.9em}\
.mode-row label{display:flex;align-items:center;gap:.35em;cursor:pointer}\
.sep{height:1px;background:rgba(128,128,128,.2);margin:.9em 0}\
#xwrt-output{display:none;margin-top:.75em;background:#111;color:#ccc;padding:.6em .9em;border-radius:3px;font-family:monospace;font-size:.82em;white-space:pre-wrap;max-height:180px;overflow-y:auto}\
';

var callStatus = rpc.declare({
    object: 'xwrt',
    method: 'status',
    expect: {}
});

var callAction = rpc.declare({
    object: 'xwrt',
    method: 'action',
    params: ['action', 'mode', 'url'],
    expect: {}
});

function setText(id, val) {
    var el = document.getElementById(id);
    if (el) el.textContent = val || '—';
}

function showOutput(text) {
    var box = document.getElementById('xwrt-output');
    if (!box) return;
    box.textContent = text || '';
    box.style.display = text ? '' : 'none';
}

function applyStatus(s) {
    var badge = document.getElementById('st-running');
    if (badge) {
        badge.textContent = s.running ? 'Running' : 'Stopped';
        badge.className = 'badge ' + (s.running ? 'badge-ok' : 'badge-stopped');
    }
    setText('st-pid',        s.pid || '—');
    setText('st-mode',       s.mode ? s.mode.toUpperCase() : '—');
    setText('st-mihomo-ver', s.mihomo_version ? 'v' + s.mihomo_version : '—');
    setText('st-xwrt-ver',   s.xwrt_version   ? 'v' + s.xwrt_version   : '—');

    if (s.mode && !window._xwrtModeDirty) {
        var r = document.getElementById('mode-' + s.mode);
        if (r) r.checked = true;
    }

    var inp = document.getElementById('sub-url-input');
    if (inp && s.sub_url && !inp._dirty) inp.value = s.sub_url;

    if (s.lan_ip) {
        var link = document.getElementById('mihomo-ui-link');
        if (link) {
            link.href = 'http://' + s.lan_ip + ':9090/ui';
            link.style.opacity = '';
            link.style.pointerEvents = '';
        }
    }
}

function doAction(action, params) {
    showOutput('');
    return callAction(
        action,
        (params && params.mode) || null,
        (params && params.url)  || null
    ).then(function(d) {
        if (d && d.result) showOutput(d.result);
        return callStatus().then(applyStatus);
    }).catch(function(e) { showOutput('Error: ' + e); });
}

return view.extend({
    load: function() {
        return callStatus();
    },

    render: function(status) {
        var node = E('div', {}, [
            E('style', {}, css),
            E('h2', {}, 'xWRT'),

            /* ── Stat cards ── */
            E('div', { 'class': 'xwrt-cards' }, [
                E('div', { 'class': 'xwrt-card' }, [
                    E('div', { 'class': 'xwrt-card-label' }, 'Status'),
                    E('div', { 'class': 'xwrt-card-value' }, [
                        E('span', { id: 'st-running', 'class': 'badge badge-stopped' }, '—')
                    ])
                ]),
                E('div', { 'class': 'xwrt-card' }, [
                    E('div', { 'class': 'xwrt-card-label' }, 'Config Variant'),
                    E('div', { id: 'st-mode', 'class': 'xwrt-card-value' }, '—')
                ]),
                E('div', { 'class': 'xwrt-card' }, [
                    E('div', { 'class': 'xwrt-card-label' }, 'PID'),
                    E('div', { id: 'st-pid', 'class': 'xwrt-card-value' }, '—')
                ]),
                E('div', { 'class': 'xwrt-card' }, [
                    E('div', { 'class': 'xwrt-card-label' }, 'Versions'),
                    E('div', { 'class': 'xwrt-card-value small' }, [
                        E('div', { id: 'st-mihomo-ver' }, '—'),
                        E('div', { id: 'st-xwrt-ver'   }, '—')
                    ])
                ])
            ]),

            /* ── Service Control ── */
            E('div', { 'class': 'xwrt-tab-header' }, 'Service Control'),
            E('div', { 'class': 'xwrt-tab-body' }, [
                E('div', { 'class': 'btn-row' }, [
                    E('button', {
                        'class': 'btn cbi-button cbi-button-action',
                        'click': function() { doAction('start'); }
                    }, 'Start'),
                    E('button', {
                        'class': 'btn cbi-button cbi-button-negative',
                        'click': function() { doAction('stop'); }
                    }, 'Stop'),
                    E('button', {
                        'class': 'btn cbi-button',
                        'click': function() { doAction('restart'); }
                    }, 'Restart'),
                    E('a', {
                        id: 'mihomo-ui-link',
                        href: '#',
                        target: '_blank',
                        'class': 'btn cbi-button',
                        style: 'opacity:.4;pointer-events:none'
                    }, 'Mihomo UI →')
                ]),
                E('div', { 'class': 'sep' }),
                E('div', { 'class': 'mode-row' }, [
                    E('label', {}, [
                        E('input', {
                            type: 'radio', name: 'xwrt-mode',
                            id: 'mode-vpn', value: 'vpn',
                            'change': function() { window._xwrtModeDirty = true; }
                        }),
                        ' VPN ', E('small', {}, '(all traffic except RU)')
                    ]),
                    E('label', {}, [
                        E('input', {
                            type: 'radio', name: 'xwrt-mode',
                            id: 'mode-direct', value: 'direct',
                            'change': function() { window._xwrtModeDirty = true; }
                        }),
                        ' Direct ', E('small', {}, '(blocked sites only)')
                    ]),
                    E('button', {
                        'class': 'btn cbi-button cbi-button-negative',
                        'click': function() {
                            var sel = document.querySelector('input[name="xwrt-mode"]:checked');
                            if (!sel) return showOutput('Select a mode first.');
                            doAction('mode', { mode: sel.value })
                                .then(function() { window._xwrtModeDirty = false; });
                        }
                    }, 'Reset Config')
                ]),
                E('pre', { id: 'xwrt-output' })
            ]),

            /* ── Subscription ── */
            E('div', { 'class': 'xwrt-tab-header' }, 'Subscription'),
            E('div', { 'class': 'xwrt-tab-body' }, [
                E('div', { 'class': 'sub-row' }, [
                    E('input', {
                        id: 'sub-url-input',
                        type: 'text',
                        'class': 'cbi-input-text',
                        placeholder: 'https://…',
                        'input': function() { this._dirty = true; }
                    }),
                    E('button', {
                        'class': 'btn cbi-button cbi-button-action',
                        'click': function() {
                            var inp = document.getElementById('sub-url-input');
                            if (!inp || !inp.value) return showOutput('Enter a subscription URL.');
                            doAction('sub', { url: inp.value })
                                .then(function() { if (inp) inp._dirty = false; });
                        }
                    }, 'Set & Update')
                ]),
                E('div', { 'class': 'btn-row' }, [
                    E('button', {
                        'class': 'btn cbi-button',
                        'click': function() { doAction('update-sub'); }
                    }, 'Update Sub'),
                    E('button', {
                        'class': 'btn cbi-button',
                        'click': function() { doAction('update-rules'); }
                    }, 'Update Rules'),
                    E('button', {
                        'class': 'btn cbi-button',
                        'click': function() { doAction('update-bin'); }
                    }, 'Update Kernel')
                ])
            ])
        ]);

        applyStatus(status);

        poll.add(function() {
            return callStatus().then(applyStatus);
        }, 3);

        return node;
    },

    handleSaveApply: null,
    handleSave:      null,
    handleReset:     null
});
