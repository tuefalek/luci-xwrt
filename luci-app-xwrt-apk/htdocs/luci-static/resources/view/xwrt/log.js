'use strict';
'require view';
'require rpc';
'require poll';

var callLogdata = rpc.declare({
    object: 'xwrt',
    method: 'get_logdata',
    expect: { log: '' }
});

var css = '\
#log-toolbar{display:flex;align-items:center;gap:1em;margin-bottom:.5em}\
#live-indicator{font-weight:bold;color:#98c379}\
#live-indicator.paused{color:#888}\
#log-pre{background:#1e1e2e;color:#cdd6f4;padding:.75em 1em;border-radius:4px;font-family:monospace;font-size:.82em;white-space:pre-wrap;overflow-y:auto;max-height:70vh;min-height:200px}\
';

return view.extend({
    load: function() {
        return callLogdata();
    },

    render: function(data) {
        var paused     = false;
        var autoScroll = true;

        var node = E('div', {}, [
            E('style', {}, css),
            E('h2', {}, 'Log — mihomo'),

            E('div', { id: 'log-toolbar' }, [
                E('span', { id: 'live-indicator' }, '● LIVE'),
                E('button', {
                    id: 'btn-pause',
                    'class': 'btn cbi-button',
                    'click': function() {
                        paused = !paused;
                        var ind = document.getElementById('live-indicator');
                        var btn = document.getElementById('btn-pause');
                        if (paused) {
                            ind.textContent = '⏸ PAUSED';
                            ind.className = 'paused';
                            btn.textContent = 'Resume';
                        } else {
                            ind.textContent = '● LIVE';
                            ind.className = '';
                            btn.textContent = 'Pause';
                        }
                    }
                }, 'Pause'),
                E('label', {}, [
                    E('input', {
                        type: 'checkbox',
                        checked: true,
                        'change': function() { autoScroll = this.checked; }
                    }),
                    ' Auto-scroll'
                ]),
                E('button', {
                    'class': 'btn cbi-button',
                    'click': function() {
                        var pre = document.getElementById('log-pre');
                        if (pre) { pre.textContent = ''; }
                    }
                }, 'Clear')
            ]),

            E('pre', { id: 'log-pre' }, data.log || '(no log entries)')
        ]);

        poll.add(function() {
            if (paused) return;
            return callLogdata().then(function(d) {
                var pre = document.getElementById('log-pre');
                if (!pre) return;
                pre.textContent = d.log || '';
                if (autoScroll) pre.scrollTop = pre.scrollHeight;
            });
        }, 3);

        return node;
    },

    handleSaveApply: null,
    handleSave:      null,
    handleReset:     null
});
