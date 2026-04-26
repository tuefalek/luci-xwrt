module("luci.controller.xwrt", package.seeall)

local sys  = require "luci.sys"
local http = require "luci.http"
local fs   = require "nixio.fs"
local json = require "luci.jsonc"

local CONFIG_PATH = "/etc/mihomo/config.yaml"
local MODE_PATH   = "/etc/mihomo/mode.txt"
local SUB_PATH    = "/etc/mihomo/sub.txt"

function index()
    if not fs.access("/usr/bin/xwrt") then return end

    local e = entry(
        {"admin", "services", "xwrt"},
        alias("admin", "services", "xwrt", "overview"),
        _("xWRT"), 60
    )
    e.dependent = false

    entry({"admin", "services", "xwrt", "overview"},
          template("xwrt/overview"), _("Overview"), 10)

    local act = entry({"admin", "services", "xwrt", "action"},
                      call("action_post"), nil)
    act.leaf = true

    entry({"admin", "services", "xwrt", "config"},
          call("action_config"), _("Config Editor"), 20)

    entry({"admin", "services", "xwrt", "log"},
          template("xwrt/log"), _("Log"), 30)

    local st = entry({"admin", "services", "xwrt", "status"},
                     call("action_status"), nil)
    st.leaf = true

    local ld = entry({"admin", "services", "xwrt", "logdata"},
                     call("action_logdata"), nil)
    ld.leaf = true
end

-- Run /usr/bin/xwrt with given args, capture stdout+stderr
local function xwrt_exec(args)
    return (sys.exec("/usr/bin/xwrt " .. args .. " 2>&1") or ""):gsub("%s+$", "")
end

local function get_lan_ip()
    local out = sys.exec(
        "ip addr show br-lan 2>/dev/null" ..
        " | awk '/inet /{split($2,a,\"/\"); print a[1]; exit}'"
    )
    return (out or ""):gsub("%s+$", "")
end

local function read_trimmed(path)
    return (fs.readfile(path) or ""):gsub("%s+$", "")
end

-- Wrap value in single quotes, escaping any embedded single quotes
local function shell_quote(s)
    return "'" .. tostring(s):gsub("'", "'\\''") .. "'"
end

local function check_token()
    local req_tok  = http.formvalue("token")
    local auth_tok = (require "luci.dispatcher").context.authtoken
    return req_tok ~= nil and req_tok == auth_tok
end

local function json_error(code, msg)
    http.status(code, msg)
    http.prepare_content("application/json")
    http.write(json.stringify({ok = false, error = msg}))
end

-- POST /admin/services/xwrt/action
-- Params: action=start|stop|restart|mode|sub|update-sub|update-rules|update-bin
--         mode=vpn|direct   (for action=mode)
--         url=<url>          (for action=sub)
function action_post()
    if http.getenv("REQUEST_METHOD") ~= "POST" then
        json_error(405, "Method Not Allowed")
        return
    end
    if not check_token() then
        json_error(403, "Invalid CSRF token")
        return
    end

    local act = http.formvalue("action") or ""
    local output

    if act == "start" then
        output = xwrt_exec("start")

    elseif act == "stop" then
        output = xwrt_exec("stop")

    elseif act == "restart" then
        output = xwrt_exec("restart")

    elseif act == "mode" then
        local mode = http.formvalue("mode") or ""
        if mode ~= "vpn" and mode ~= "direct" then
            json_error(400, "mode must be vpn or direct")
            return
        end
        output = xwrt_exec("mode " .. mode)

    elseif act == "sub" then
        local url = http.formvalue("url") or ""
        if url ~= "" then
            output = xwrt_exec("sub " .. shell_quote(url))
        else
            output = xwrt_exec("sub")
        end

    elseif act == "update-sub" then
        output = xwrt_exec("update-sub")

    elseif act == "update-rules" then
        output = xwrt_exec("update-rules")

    elseif act == "update-bin" then
        output = xwrt_exec("update-bin")

    else
        json_error(400, "Unknown action: " .. act)
        return
    end

    http.prepare_content("application/json")
    http.write(json.stringify({ok = true, result = output}))
end

-- GET  /admin/services/xwrt/config  → render editor with current config.yaml
-- POST /admin/services/xwrt/config  → save posted content to config.yaml
function action_config()
    local method = http.getenv("REQUEST_METHOD")

    if method == "POST" then
        if not check_token() then
            json_error(403, "Invalid CSRF token")
            return
        end
        local content = http.formvalue("config") or ""
        local ok = fs.writefile(CONFIG_PATH, content)
        http.prepare_content("application/json")
        http.write(json.stringify({ok = ok ~= nil}))
        return
    end

    local content = fs.readfile(CONFIG_PATH) or ""
    require("luci.template").render("xwrt/config_editor", {yaml_content = content})
end

-- GET /admin/services/xwrt/status → JSON status for AJAX polling
function action_status()
    local status_out = xwrt_exec("status"):lower()
    local running = status_out:find("running") ~= nil
                    and status_out:find("not running") == nil

    local pid = (sys.exec("pidof mihomo 2>/dev/null | awk '{print $1}'") or ""):gsub("%s+$", "")

    local mode    = read_trimmed(MODE_PATH)
    local sub_url = read_trimmed(SUB_PATH)
    local lan_ip  = get_lan_ip()

    local ver_out    = xwrt_exec("version")
    local xwrt_ver   = ver_out:match("[Xx]wrt[%s:v]+([%d%.%-]+)") or ""
    local mihomo_ver = ver_out:match("[Mm]ihomo[%s:v]+([%d%.%-]+)") or ""

    http.prepare_content("application/json")
    http.write(json.stringify({
        running        = running,
        pid            = pid,
        mode           = mode,
        sub_url        = sub_url,
        lan_ip         = lan_ip,
        xwrt_version   = xwrt_ver,
        mihomo_version = mihomo_ver,
    }))
end

-- GET /admin/services/xwrt/logdata → last 50 mihomo log lines as JSON
function action_logdata()
    local lines = sys.exec("logread 2>/dev/null | grep -i mihomo | tail -50") or ""
    http.prepare_content("application/json")
    http.write(json.stringify({log = lines}))
end
