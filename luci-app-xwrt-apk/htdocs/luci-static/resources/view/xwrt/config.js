'use strict';
'require view';
'require rpc';
'require ui';

var css = '\
.editor-wrap{position:relative;border:1px solid #444;border-radius:3px;overflow:hidden;margin-bottom:.6em;line-height:1.45;font-family:"Courier New",Courier,monospace;font-size:.83em}\
.editor-wrap .hl-layer,.editor-wrap textarea{font:inherit;line-height:inherit;padding:.6em .8em;margin:0;border:none;outline:none;box-sizing:border-box;width:100%;height:540px;white-space:pre;overflow-wrap:normal;overflow:auto;resize:none;tab-size:2}\
.hl-layer{position:absolute;top:0;left:0;pointer-events:none;background:#1e1e2e;color:#cdd6f4;overflow:hidden}\
.editor-wrap textarea{position:relative;background:transparent;color:transparent;caret-color:#cdd6f4;z-index:1;resize:vertical}\
.y-comment{color:#5c6370;font-style:italic}.y-doc{color:#56b6c2;font-weight:bold}\
.y-key{color:#61afef}.y-colon{color:#abb2bf}.y-str{color:#98c379}\
.y-num{color:#d19a66}.y-bool{color:#c678dd}.y-anchor{color:#e06c75}.y-block{color:#56b6c2}\
.xwrt-btn-row{display:flex;gap:.5em;align-items:center;margin-bottom:.5em}\
#save-result{font-size:.9em;margin-left:.5em}\
.ok{color:#98c379}.err{color:#e06c75}\
#cmd-out{display:none;margin-top:.6em;background:#111;color:#ccc;padding:.6em .9em;border-radius:3px;font-family:monospace;font-size:.82em;white-space:pre-wrap;max-height:160px;overflow-y:auto}\
';

var callGetConfig = rpc.declare({
    object: 'xwrt',
    method: 'get_config',
    expect: { content: '' }
});

var callSetConfig = rpc.declare({
    object: 'xwrt',
    method: 'set_config',
    params: ['content'],
    expect: { ok: false }
});

var callAction = rpc.declare({
    object: 'xwrt',
    method: 'action',
    params: ['action', 'mode', 'url'],
    expect: {}
});

/* ── YAML tokenizer ── */
var BOOL_RE   = /^(true|false|yes|no|on|off)\s*$/i;
var NULL_RE   = /^(null|~)\s*$/i;
var NUM_RE    = /^-?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?\s*$/;

function esc(s) {
    return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function tokenizeValue(v) {
    if (!v) return '';
    if (/^[&*]/.test(v))  return '<span class="y-anchor">' + esc(v) + '</span>';
    if (/^["']/.test(v))  return '<span class="y-str">'    + esc(v) + '</span>';
    if (/^[|>]/.test(v))  return '<span class="y-block">'  + esc(v) + '</span>';
    if (BOOL_RE.test(v))  return '<span class="y-bool">'   + esc(v) + '</span>';
    if (NULL_RE.test(v))  return '<span class="y-bool">'   + esc(v) + '</span>';
    if (NUM_RE.test(v))   return '<span class="y-num">'    + esc(v) + '</span>';
    return '<span class="y-str">' + esc(v) + '</span>';
}

function tokenizeLine(line) {
    var m;
    if (!line.trim()) return esc(line);
    if (/^\s*#/.test(line))
        return '<span class="y-comment">' + esc(line) + '</span>';
    if (/^(---|\.\.\.)/.test(line.trim()))
        return '<span class="y-doc">' + esc(line) + '</span>';

    var im = line.match(/^(\s*)([\s\S]*)$/);
    var out = esc(im[1]);
    var rest = im[2];

    m = rest.match(/^(-\s+)([\s\S]*)$/);
    if (m) { out += '<span class="y-key">-</span> '; rest = m[2]; }

    m = rest.match(/^([^:#\[{'"\|>]+?)(\s*:)(\s*)([\s\S]*)$/);
    if (m) {
        var valRaw = m[4];
        var valTrim = valRaw, comment = '';
        if (!/^["']/.test(valRaw.trim())) {
            var ci = valRaw.indexOf(' #');
            if (ci !== -1) { comment = valRaw.slice(ci); valTrim = valRaw.slice(0, ci); }
        }
        out += '<span class="y-key">' + esc(m[1]) + '</span>';
        out += '<span class="y-colon">' + esc(m[2]) + '</span>';
        out += esc(m[3]);
        out += tokenizeValue(valTrim.trim());
        if (comment) out += '<span class="y-comment">' + esc(comment) + '</span>';
        return out;
    }
    return out + tokenizeValue(rest.trim());
}

function highlight(text) {
    return text.split('\n').map(tokenizeLine).join('\n');
}

return view.extend({
    load: function() {
        return callGetConfig();
    },

    render: function(data) {
        var content = data.content || '';

        var node = E('div', {}, [
            E('style', {}, css),
            E('h2', {}, 'Config Editor — config.yaml'),
            E('p', { 'class': 'cbi-section-descr' },
                'Warning: this file is overwritten by "xwrt mode" and "xwrt sub". ' +
                'Manual edits survive only until the next mode switch or subscription update.'),

            E('div', { 'class': 'xwrt-btn-row' }, [
                E('button', {
                    'class': 'btn cbi-button cbi-button-action',
                    'click': function() { save(false); }
                }, 'Save'),
                E('button', {
                    'class': 'btn cbi-button cbi-button-action',
                    'click': function() { save(true); }
                }, 'Save & Restart'),
                E('span', { id: 'save-result' })
            ]),

            E('div', { 'class': 'editor-wrap' }, [
                E('div', { 'class': 'hl-layer', id: 'yaml-hl', 'aria-hidden': 'true' }),
                E('textarea', {
                    id: 'cfg-textarea',
                    spellcheck: 'false',
                    autocomplete: 'off',
                    'input':  function() { syncHL(); },
                    'scroll': function() { syncScroll(this); },
                    'keydown': function(e) {
                        if (e.key !== 'Tab') return;
                        e.preventDefault();
                        var s = this.selectionStart, en = this.selectionEnd;
                        this.value = this.value.slice(0,s) + '  ' + this.value.slice(en);
                        this.selectionStart = this.selectionEnd = s + 2;
                        syncHL();
                    }
                }, content)
            ]),

            E('pre', { id: 'cmd-out' })
        ]);

        /* init highlighting after DOM is ready */
        requestAnimationFrame(function() {
            syncHL();
        });

        function syncHL() {
            var ta = document.getElementById('cfg-textarea');
            var hl = document.getElementById('yaml-hl');
            if (ta && hl) hl.innerHTML = highlight(ta.value) + '\n';
        }

        function syncScroll(ta) {
            var hl = document.getElementById('yaml-hl');
            if (hl) { hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft; }
        }

        function setResult(html) {
            var el = document.getElementById('save-result');
            if (el) el.innerHTML = html;
        }

        function showCmd(text) {
            var el = document.getElementById('cmd-out');
            if (!el) return;
            el.textContent = text || '';
            el.style.display = text ? '' : 'none';
        }

        function save(withRestart) {
            var ta = document.getElementById('cfg-textarea');
            if (!ta) return;
            setResult('<em>Saving…</em>');
            showCmd('');
            callSetConfig(ta.value).then(function(d) {
                if (!d || !d.ok) { setResult('<span class="err">✗ Save failed</span>'); return; }
                if (!withRestart) { setResult('<span class="ok">✓ Saved</span>'); return; }
                setResult('<em>Saved — restarting…</em>');
                return callAction('restart', null, null).then(function(d2) {
                    setResult('<span class="ok">✓ Saved & Restarted</span>');
                    showCmd((d2 && d2.result) || '');
                });
            }).catch(function(e) { setResult('<span class="err">Error: ' + e + '</span>'); });
        }

        return node;
    },

    handleSaveApply: null,
    handleSave:      null,
    handleReset:     null
});
