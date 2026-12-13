#!/bin/sh
# Container start (the hermes user): points the three agent profiles (made at build time) at OpenRouter, then starts
# the API. Quick: no Hermes setup runs here.
set -eu
export HOME="${HOME:-/opt/data}" HERMES_HOME="${HERMES_HOME:-/opt/data}"
mkdir -p "${XDG_RUNTIME_DIR:-/tmp/hermes-runtime}"
: "${OPENROUTER_API_KEY:?OPENROUTER_API_KEY is not set}"
MODEL="${HERMES_MODEL:-nvidia/nemotron-3-ultra-550b-a55b:free}"
FALLBACK="${HERMES_FALLBACK_MODEL:-deepseek/deepseek-chat}"

for dir in /opt/api/hermes/profiles/*/; do
  p=$(basename "$dir")
  [ -d "$HERMES_HOME/profiles/$p" ] || hermes profile create "$p" >/dev/null
  cp "$dir/SOUL.md" "$HERMES_HOME/profiles/$p/SOUL.md"
  # Text only: the agents get their data in the prompt and reply with JSON. No terminal, files, web or memory.
  cat > "$HERMES_HOME/profiles/$p/config.yaml" <<YAML
model:
  provider: openrouter
  default: $MODEL
  api_mode: chat_completions
fallback_providers:
  - provider: openrouter
    model: $FALLBACK
platform_toolsets:
  cli: []
agent:
  disabled_toolsets: [terminal, file, web, browser, code_execution, skills, memory, delegation, cronjob]
YAML
  chmod 600 "$HERMES_HOME/profiles/$p/config.yaml"
  # The key lives in the profile's .env (Hermes reads it there); the API never passes its own secrets to Hermes.
  envf="$HERMES_HOME/profiles/$p/.env"
  touch "$envf"
  grep -v '^OPENROUTER_API_KEY=' "$envf" > "$envf.tmp" || true
  printf 'OPENROUTER_API_KEY=%s\n' "$OPENROUTER_API_KEY" >> "$envf.tmp"
  mv "$envf.tmp" "$envf"
  chmod 600 "$envf"
done
mkdir -p "$HERMES_HOME/hermes-runs"
unset OPENROUTER_API_KEY

exec /opt/api/venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000 --proxy-headers --forwarded-allow-ips='*' --workers 1
