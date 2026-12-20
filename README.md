# Home Server

Легковесный локальный веб-портал для домашнего сервера на старом ноутбуке (Arch Linux) с поддержкой локальной разработки и тестирования на Windows. Построен на **FastAPI** и чистом **HTML / CSS / Vanilla JS** — без сборщиков, фреймворков, БД и внешних CDN.

> **Важно о безопасности:** портал работает **без авторизации** и рассчитан строго на доверенную домашнюю Wi-Fi сеть. Не пробрасывайте порт в интернет напрямую — для удалённого доступа используйте VPN (например, Tailscale или WireGuard).

## Возможности (3 модуля)

1. **Файлы** (`storage.py`) — минимальное облачное хранилище: просмотр и создание папок, потоковая загрузка файлов чанками (без перегрузки RAM), скачивание и удаление.
2. **Сайты** (`sites.py`) — хостинг статики: любая папка с `index.html` в `data/sites/` автоматически появляется в списке и открывается по адресу `/sites/<имя>/` без перезапуска сервера.
3. **Скрипты** (`scripts.py`) — запуск Python-скриптов: любой `*.py` файл в `data/scripts/` можно запустить или остановить из браузера и наблюдать его `stdout`/`stderr` в реальном времени через WebSocket.

В репозиторий включены два демо-примера: `data/sites/hello/` и `data/scripts/demo.py`. Остальное содержимое папки `data/` исключено из Git.

## Быстрый старт

### 1. Создание виртуального окружения и установка зависимостей

**Arch Linux / Linux:**
```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

**Windows (PowerShell):**
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 2. Запуск сервера

```bash
uvicorn main:app --host 0.0.0.0 --port 8000
```

После запуска портал доступен по адресу `http://localhost:8000` (или `http://<IP-сервера>:8000` из локальной сети).

### 3. Запуск автотестов

```bash
pytest -v
```

## Данные и управление по SSH

По умолчанию сервер хранит данные в папке `./data` со структурой:
- `data/storage/` — загруженные файлы;
- `data/sites/` — папки со статическими сайтами (в каждой должен быть `index.html`);
- `data/scripts/` — Python-скрипты (`*.py`).

Путь к директории данных можно переопределить через переменную окружения `DATA_DIR`:

```bash
DATA_DIR=/srv/home-server-data uvicorn main:app --host 0.0.0.0 --port 8000
```

Сайты и скрипты добавляются и редактируются напрямую на сервере по SSH (или `scp`/`rsync`) — сервер обнаруживает их динамически без перезапуска. Обновление самого портала выполняется через `git pull`.

## Автозапуск на Arch Linux (`systemd`)

Создайте файл `/etc/systemd/system/home-server.service` (замените `youruser` и путь `/home/youruser/home-server` на ваши):

```ini
[Unit]
Description=Home Server Web Portal
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=youruser
WorkingDirectory=/home/youruser/home-server
Environment=DATA_DIR=/home/youruser/home-server/data
ExecStart=/home/youruser/home-server/.venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000
Restart=on-failure
RestartSec=3

[Install]
WantedBy=multi-user.target
```

Включите и запустите сервис:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now home-server.service
sudo systemctl status home-server.service
```

Просмотр логов сервиса:

```bash
journalctl -u home-server.service -f
```

## Полезные настройки для старого ноутбука

### Работа с закрытой крышкой (без перехода в сон)

В `/etc/systemd/logind.conf` раскомментируйте и задайте:

```ini
HandleLidSwitch=ignore
HandleLidSwitchExternalPower=ignore
```

Примените настройки:

```bash
sudo systemctl restart systemd-logind
```

### Доступ по `.local`-имени вместо IP (`avahi-daemon`)

Чтобы открывать сервер по адресу вроде `http://homeserver.local:8000`:

```bash
sudo pacman -S avahi nss-mdns
sudo systemctl enable --now avahi-daemon.service
```

Имя хоста можно задать командой `sudo hostnamectl set-hostname homeserver`.
