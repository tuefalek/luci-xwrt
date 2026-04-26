# luci-app-xwrt

LuCI web interface для [xwrt](https://github.com/tuefalek/xwrt) — CLI-утилиты управления mihomo (прозрачный прокси) на OpenWRT.

Модуль не дублирует логику xwrt, а только предоставляет UI: все действия делегируются `/usr/bin/xwrt`.

## Требования

| Компонент | Версия |
|-----------|--------|
| OpenWRT | 25.12.0+ |
| xwrt | установлен (`/usr/bin/xwrt`) |
| LuCI | classic (Lua + HTM) |
| Пакетный менеджер | apk |

Тестировалось на Xiaomi AX3600 (aarch64).

## Страницы

### Overview `/admin/services/xwrt`
- Статус-карточка: Running/Stopped, PID, режим, версии mihomo и xwrt
- Кнопки: Start / Stop / Restart
- Переключатель режима: VPN (весь трафик) / Direct (только заблокированные сайты)
- Управление подпиской: текущий URL, обновление URL, горячая перезагрузка
- Кнопка обновления бинарника mihomo
- Ссылка на Mihomo Web UI (`http://<LAN-IP>:9090/ui`)
- Статус обновляется автоматически каждые 3 секунды

### Config Editor `/admin/services/xwrt/config`
- Редактирование `/etc/mihomo/config.yaml`
- Save / Save & Restart
- Предупреждение: файл перезаписывается командами `xwrt mode` и `xwrt sub`

### Log `/admin/services/xwrt/log`
- Последние 50 строк `logread | grep -i mihomo`
- Авто-обновление каждые 3 секунды, кнопка Pause/Resume

## Установка

### Через OpenWRT SDK (сборка пакета)

```sh
# Разместить пакет в feeds
cp -r luci-app-xwrt <SDK>/feeds/luci/applications/

# Собрать
cd <SDK>
make package/luci-app-xwrt/compile V=s

# Пакет окажется в bin/packages/<arch>/luci/luci-app-xwrt_*.ipk
```

### Ручная установка на роутер (для разработки)

```sh
ROUTER=192.168.1.1

scp luci-app-xwrt/luasrc/controller/xwrt.lua \
    root@$ROUTER:/usr/lib/lua/luci/controller/

scp -r luci-app-xwrt/luasrc/view/xwrt \
    root@$ROUTER:/usr/lib/lua/luci/view/

scp -r luci-app-xwrt/htdocs/luci-static/resources/xwrt \
    root@$ROUTER:/www/luci-static/resources/

# Сбросить кеш маршрутов LuCI
ssh root@$ROUTER "rm -f /tmp/luci-indexcache"
```

Перезагрузка роутера не нужна — LuCI подхватывает изменения при следующем запросе.

## Структура репозитория

```
luci-app-xwrt/
├── Makefile                                    ← сборка через luci.mk
├── luasrc/
│   ├── controller/xwrt.lua                    ← маршруты и обработчики
│   └── view/xwrt/
│       ├── overview.htm
│       ├── config_editor.htm
│       └── log.htm
├── root/usr/share/luci/menu.d/
│   └── luci-app-xwrt.json                     ← регистрация в меню
└── htdocs/luci-static/resources/xwrt/
    └── xwrt.js                                ← AJAX polling и действия
```

## API-эндпоинты

| Метод | Путь | Описание |
|-------|------|----------|
| GET | `/admin/services/xwrt` | Overview (redirect) |
| GET | `/admin/services/xwrt/status` | JSON: статус, режим, IP, версии |
| POST | `/admin/services/xwrt/action` | Управление: start/stop/restart/mode/sub/update-* |
| GET | `/admin/services/xwrt/config` | Редактор конфига |
| POST | `/admin/services/xwrt/config` | Сохранить конфиг |
| GET | `/admin/services/xwrt/log` | Просмотр лога |
| GET | `/admin/services/xwrt/logdata` | JSON: последние 50 строк лога |

Все POST-запросы требуют CSRF-токен LuCI (поле `token`).

## Связанные проекты

- [xwrt](https://github.com/tuefalek/xwrt) — CLI-утилита (основной проект)
- [mihomo](https://github.com/MetaCubeX/mihomo) — прокси-ядро
