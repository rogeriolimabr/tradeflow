#!/data/data/com.termux/files/usr/bin/bash
# Instala e prepara o TradeFlow no Termux (Android 64 bits).
# Uso:  bash instalar-termux.sh
set -e
cd "$(dirname "$0")"

echo "==> A verificar o Node.js"
precisa_node=1
if command -v node >/dev/null 2>&1; then
  if node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)'; then precisa_node=0; fi
fi
if [ "$precisa_node" = "1" ]; then
  pkg update -y
  pkg install -y nodejs-lts
fi
node -v
node -e 'require("node:sqlite")' 2>/dev/null || { echo "ERRO: este Node não tem SQLite embutido. Rode: pkg upgrade && pkg install nodejs-lts"; exit 1; }

arq=$(uname -m)
if [ "$arq" != "aarch64" ]; then
  echo "AVISO: este telemóvel é $arq. O TradeFlow precisa de Android 64 bits (aarch64)."
fi

export NEXT_TELEMETRY_DISABLED=1
[ -f .env ] || cp .env.example .env

echo "==> A instalar dependências (pode demorar alguns minutos)"
npm install --no-audit --no-fund

if [ ! -f data/tradeflow.db ] && [ ! -f data/empresas.json ]; then
  echo "==> A carregar os cadastros do TradeFlow"
  npm run amostra
  echo "==> A trazer o histórico de campo e o catálogo do Base44 (sem duplicar)"
  npm run importar-base44
fi

echo "==> A compilar"
npm run build

echo
echo "Pronto! Para iniciar:   npm start"
echo "Depois abra no navegador do telemóvel:  http://localhost:3000"
echo "Dica: rode 'termux-wake-lock' para o Android não parar o servidor."
