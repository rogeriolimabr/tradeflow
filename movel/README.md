# App nativa TradeFlow (Capacitor)

Para promotores, motoristas e vendedores no terreno (decisão D5). Os ecrãs são os mesmos do site,
gerados como ficheiros estáticos; os dados vêm da API na Vercel com token (D7) e o trabalho do dia fica no telemóvel.

## Gerar o APK (na nuvem, sem Android Studio no telemóvel)
O fluxo `.github/workflows/app-android.yml` gera o APK a cada versão marcada (`app-v*`) ou manualmente.
Precisa do segredo `TF_API` no GitHub (endereço da API, ex.: `https://tradeflow.vercel.app`).

## Gerar num computador com Android SDK
```bash
cd ..   && TF_API=https://<projeto>.vercel.app npm run build:app
cd movel && npm install && npx cap add android   # só na primeira vez
npm run apk
```

## Regras
- Dependências nativas só aqui (`movel/package.json`) — o projeto web mantém a lista da regra R11 (D8).
- O código web não importa pacotes `@capacitor/*`: usa os plugins pelo objeto `window.Capacitor` quando existe.
