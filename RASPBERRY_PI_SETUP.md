# Raspberry Pi Module 4 gateway setup

The exact Raspberry Pi OS, architecture, Python version and available resources must be checked over SSH before installation. This change reuses the existing FastAPI `safebath.service` on port 8000; it does not start a competing API service. Keep the gateway on the local network and terminate WSS at a TLS proxy.

## Add Python dependency

From the repository copy installed on the Pi:

```bash
cd /opt/safebath-ai
sudo -u safebath venv/bin/pip install 'websockets>=14,<16'
```

Add these values to `/etc/safebath/safebath.env` (mode 0600), using long random secrets and never checking them in:

```bash
SAFEBATH_AUDIO_DEVICE_SECRETS=audio-01:REPLACE_WITH_RANDOM_DEVICE_SECRET
SAFEBATH_AUDIO_DASHBOARD_TOKEN=REPLACE_WITH_RANDOM_ADMIN_SESSION_TOKEN
OPENAI_API_KEY=
SAFEBATH_REALTIME_MODEL=gpt-realtime-2.1
SAFEBATH_REALTIME_VOICE=marin
SAFEBATH_REALTIME_SESSION_SECONDS=900
SAFEBATH_REALTIME_MAX_SESSION_SECONDS=1800
```

Generate secrets locally with `openssl rand -hex 32`. Put the device secret into the ESP32's ignored `Module4Credentials.h`, along with the SHA-1 fingerprint of the TLS certificate. The dashboard token is entered into the admin console for that browser session; do not store it in frontend environment variables.

## TLS proxy

Configure Nginx or another maintained TLS reverse proxy to terminate HTTPS/WSS on the Pi and proxy `/api/` to `http://127.0.0.1:8000`, passing `Upgrade`, `Connection`, `Host`, and `X-Forwarded-For` headers. Use a CA certificate trusted by the laptop browser and pin its certificate fingerprint in the ESP32. Keep port 8000 bound/restricted to localhost or the private LAN firewall; do not port-forward either port to the public internet. Obtain the current OS and certificate management plan before choosing exact Nginx and systemd commands. The existing backend currently binds port 8000 according to its entrypoint; verify binding and firewall before enabling the proxy.

Then restart and inspect:

```bash
sudo systemctl restart safebath
sudo systemctl status safebath --no-pager
sudo journalctl -u safebath -n 100 --no-pager
```

Normal HTTP telemetry remains `/api/v1/telemetry`; continuous audio uses only the dedicated WSS endpoint. No public deployment or physical audio output is configured by these steps.
