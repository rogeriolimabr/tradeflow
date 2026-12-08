#!/usr/bin/env bash
# Laço de um turno na máquina OCI: corre uma tarefa da faixa, e logo a seguinte, sem esperar agendamentos.
# Se duas execuções seguidas acabam em menos de 90 s (nada a fazer ou limite de uso atingido), espera 30 min.
set -uo pipefail
FAIXA="${1:?faixa: b ou c}"
DIR="$HOME/tradeflow-$FAIXA"
LOG="$HOME/logs/faixa-$FAIXA.log"
export PATH="$HOME/.local/bin:$PATH"
set -a; . "$HOME/.config/tradeflow/ambiente"; set +a
[ -n "${CLAUDE_CODE_OAUTH_TOKEN:-}" ] || { echo "Falta CLAUDE_CODE_OAUTH_TOKEN em ~/.config/tradeflow/ambiente"; exit 1; }
curtas=0
while true; do
  cd "$DIR" || exit 1
  [ -f "$LOG" ] && [ "$(stat -c %s "$LOG")" -gt 52428800 ] && mv -f "$LOG" "$LOG.1"
  git fetch -q origin && git checkout -q -B desenvolvimento origin/desenvolvimento && git reset -q --hard origin/desenvolvimento && git clean -fdq
  if ! cmp -s package-lock.json .lock-instalado; then npm ci --no-audit --no-fund && cp package-lock.json .lock-instalado; fi
  echo "=== $(date -Iseconds) início" >> "$LOG"
  inicio=$(date +%s)
  timeout 2h claude -p "$(cat "docs/agentes/prompts/faixa-$FAIXA.md")" \
    --model claude-sonnet-5-5 --dangerously-skip-permissions >> "$LOG" 2>&1
  duracao=$(( $(date +%s) - inicio ))
  echo "=== $(date -Iseconds) fim (${duracao}s)" >> "$LOG"
  if [ "$duracao" -lt 90 ]; then curtas=$((curtas + 1)); else curtas=0; fi
  if [ "$curtas" -ge 2 ]; then sleep 1800; curtas=0; else sleep 20; fi
done
