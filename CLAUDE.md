# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

`luci-app-xwrt` — LuCI web interface for the `xwrt` CLI tool, which manages mihomo (transparent proxy) on OpenWRT. The module delegates all logic to `/usr/bin/xwrt`; it is pure UI.

Target platform: OpenWRT 25.12.0 (r32713), Xiaomi AX3600 (aarch64), apk package manager.

## Package layout

```
luci-app-xwrt/
├── Makefile                              ← OpenWRT build system entry point
├── luasrc/
│   ├── controller/xwrt.lua              ← all routes + handlers (runs on router)
│   └── view/xwrt/
│       ├── overview.htm                 ← main page (status, controls, mode, sub)
│       ├── config_editor.htm            ← /etc/mihomo/config.yaml editor
│       └── log.htm                      ← live log viewer
├── root/usr/share/luci/menu.d/
│   └── luci-app-xwrt.json               ← menu registration (for new LuCI)
└── htdocs/luci-static/resources/xwrt/
    └── xwrt.js                          ← AJAX polling + action POSTs (overview)
```

After `luci.mk` installs the package:
- `luasrc/**` → `/usr/lib/lua/luci/`
- `htdocs/**` → `/www/`
- `root/**`   → filesystem root

## Building

Requires the OpenWRT SDK or a full build tree. Place (or symlink) this package under `feeds/luci/applications/luci-app-xwrt`, then:

```sh
make package/luci-app-xwrt/compile V=s
```

The resulting `.ipk` is in `bin/packages/<arch>/luci/`.

## Manual install on router (development)

```sh
ROUTER=192.168.1.1

# Controller + views
scp luci-app-xwrt/luasrc/controller/xwrt.lua \
    root@$ROUTER:/usr/lib/lua/luci/controller/

scp -r luci-app-xwrt/luasrc/view/xwrt \
    root@$ROUTER:/usr/lib/lua/luci/view/

# Static JS
scp -r luci-app-xwrt/htdocs/luci-static/resources/xwrt \
    root@$ROUTER:/www/luci-static/resources/

# Clear LuCI cache so new routes are picked up
ssh root@$ROUTER "rm -f /tmp/luci-indexcache"
```

No router restart needed — LuCI rebuilds its route index on next page load.

## Architecture

### Controller (`controller/xwrt.lua`)

Single Lua module. `index()` registers all entries under `admin/services/xwrt`.

| Entry | Handler | Notes |
|-------|---------|-------|
| `overview` | `template("xwrt/overview")` | static HTML; status via AJAX |
| `action` (POST) | `action_post()` | dispatches to `xwrt <cmd>` |
| `config` (GET/POST) | `action_config()` | reads/writes config.yaml |
| `log` | `template("xwrt/log")` | fetches `/logdata` via AJAX |
| `status` (GET) | `action_status()` | JSON: running/pid/mode/versions/lan_ip |
| `logdata` (GET) | `action_logdata()` | JSON: last 50 mihomo log lines |

Key rules:
- All shell commands go through `luci.sys.exec` — never `os.execute`.
- User-supplied values (subscription URL) are wrapped with `shell_quote()` before being concatenated into shell commands.
- Every POST checks the LuCI CSRF token (`check_token()` compares `formvalue("token")` against `dispatcher.context.authtoken`).
- LAN IP is resolved at request time via `ip addr show br-lan` (not cached).

### Templates

Classic LuCI Lua templates (`.htm`). Syntax:
- `<%=expr%>` — HTML-escaped output (use for all dynamic values including URLs)
- `<%:text%>` — translated string
- `<%+name%>` — include sub-template (`header`, `footer`)

Note: `<%-expr%>` (raw output) is NOT supported by the luci-compat C template parser — use `<%=` everywhere.

Every page injects `XWRT.base` (dispatcher URL) and `XWRT.token` (CSRF) into a `<script>` block before loading `xwrt.js`.

### JavaScript (`xwrt.js`)

Loaded only by `overview.htm`. Reads `XWRT.base` / `XWRT.token` set by the template.

- `poll()` — fetches `/status` every 3 s, updates badge/mode radio/sub URL/Mihomo link.
- `postAction(action, extra)` — POSTs to `/action` with token; returns JSON promise.
- Button handlers use `bindSimple()` for fire-and-forget actions; mode and sub have inline handlers.

The log and config pages contain their own inline `<script>` blocks (no dependency on `xwrt.js`).

## xwrt commands reference

```
xwrt start | stop | restart | status
xwrt mode vpn|direct          # apply template for variant + full restart
xwrt sub                      # print current subscription URL
xwrt sub <url>                # save URL + apply current template + hot-reload via API (no restart)
xwrt update-sub               # hot-reload subscription via mihomo API (no URL/config change)
xwrt update-rules             # hot-reload rules via mihomo API
xwrt update-bin               # update mihomo binary from GitHub
xwrt version                  # print xwrt and mihomo versions
```

### Config lifecycle

`/etc/mihomo/config.yaml` is generated — never edited directly in production:

| Action | Triggers template rewrite | Restart |
|--------|--------------------------|---------|
| `xwrt sub <url>` | yes (current variant) | no — hot-reload via API |
| `xwrt mode vpn\|direct` | yes (selected variant) | yes — full restart |

Templates live in `/etc/mihomo/templates/config-vpn.yaml` and `config-direct.yaml`.
Placeholders: `__SUB_URL__` and `__LAN_IP__`.

Mihomo API listens on `http://<br-lan-ip>:9090`.

## Constraints

- Busybox ash on the router — no bash constructs in any shell strings embedded in Lua.
- `nixio.fs.readfile`/`writefile` for all file I/O (not `io.open`).
- Do not call mihomo/nft/ip directly — only through `xwrt`.
