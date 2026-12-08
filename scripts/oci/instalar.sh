#!/usr/bin/env bash
# Prepara uma máquina OCI (Ubuntu ou Oracle Linux, x86 ou ARM) para correr os turnos B e C sem parar.
# Uso (como utilizador normal com sudo, nunca root):  bash scripts/oci/instalar.sh
# Não guarda segredos de produção: a máquina só tem acesso ao GitHub e à assinatura do Claude.
set -euo pipefail
[ "$(id -u)" -ne 0 ] || { echo "Corre como utilizador normal (com sudo), não como root."; exit 1; }

# Descarrega para um ficheiro temporário e só depois executa (nada de curl | bash: o conteúdo fica à vista antes de correr).
descarregar_e_correr() {
  local url="$1"; shift
  local tmp; tmp="$(mktemp)"
  curl -fsSL --proto '=https' --tlsv1.2 -o "$tmp" "$url" || { rm -f "$tmp"; echo "Falha a descarregar $url"; exit 1; }
  [ -s "$tmp" ] || { rm -f "$tmp"; echo "Ficheiro vazio de $url"; exit 1; }
  "$@" "$tmp"
  rm -f "$tmp"
}

echo "== 1/5 Pacotes do sistema"
if command -v apt-get >/dev/null; then
  sudo apt-get update -y
  sudo apt-get install -y git curl ca-certificates build-essential
  descarregar_e_correr https://deb.nodesource.com/setup_22.x sudo -E bash
  sudo apt-get install -y nodejs
  sudo mkdir -p -m 755 /etc/apt/keyrings
  curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg | sudo tee /etc/apt/keyrings/githubcli-archive-keyring.gpg >/dev/null
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" | sudo tee /etc/apt/sources.list.d/github-cli.list >/dev/null
  sudo apt-get update -y && sudo apt-get install -y gh
else
  sudo dnf install -y git curl gcc-c++ make 'dnf-command(config-manager)'
  descarregar_e_correr https://rpm.nodesource.com/setup_22.x sudo bash
  sudo dnf install -y nodejs
  sudo dnf config-manager --add-repo https://cli.github.com/packages/rpm/gh-cli.repo
  sudo dnf install -y gh
fi
node -v

echo "== 2/5 Claude Code"
command -v claude >/dev/null || descarregar_e_correr https://claude.ai/install.sh bash
export PATH="$HOME/.local/bin:$PATH"
claude --version

echo "== 3/5 GitHub (abre o link no telemóvel e cola o código)"
gh auth status >/dev/null 2>&1 || gh auth login --hostname github.com --git-protocol https --web
gh auth setup-git

echo "== 4/5 Cópias de trabalho (uma por faixa)"
for f in b c; do
  [ -d "$HOME/tradeflow-$f/.git" ] || gh repo clone rogeriolimabr/tradeflow "$HOME/tradeflow-$f"
  (cd "$HOME/tradeflow-$f" && git config user.name "Claude" && git config user.email "noreply@anthropic.com" \
    && npm ci --no-audit --no-fund && cp package-lock.json .lock-instalado)
done

echo "== 5/5 Serviços (arrancam sozinhos, também depois de reiniciar a máquina)"
mkdir -p "$HOME/.config/systemd/user" "$HOME/.config/tradeflow" "$HOME/logs"
touch "$HOME/.config/tradeflow/ambiente" && chmod 600 "$HOME/.config/tradeflow/ambiente"
for f in b c; do
  cat > "$HOME/.config/systemd/user/tradeflow-faixa-$f.service" <<UNIT
[Unit]
Description=TradeFlow — turno da faixa $f
After=network-online.target
[Service]
ExecStart=/bin/bash $HOME/tradeflow-$f/scripts/oci/turno.sh $f
Restart=always
RestartSec=60
[Install]
WantedBy=default.target
UNIT
done
sudo loginctl enable-linger "$USER"
systemctl --user daemon-reload

cat <<FIM

Falta 1 passo: ligar a tua assinatura do Claude.
  1) corre:   claude setup-token        (abre o link no telemóvel, entra e cola o código)
  2) copia o token que ele mostrar e corre:
       echo 'CLAUDE_CODE_OAUTH_TOKEN=COLA_AQUI' > ~/.config/tradeflow/ambiente
  3) liga os turnos:
       systemctl --user enable --now tradeflow-faixa-b tradeflow-faixa-c
Para ver o que estão a fazer:  tail -f ~/logs/faixa-b.log
FIM
