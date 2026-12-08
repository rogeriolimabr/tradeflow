# Paridade: app Demanda (appId 6aa5bd899d01fb1a2cac82d2)

Inventário T9e, 2026-12-08, só leitura no Base44. Janela de uso: 90 dias, ou seja, alterações desde 2026-09-09.
Confirmado: é um marketplace de leilão inverso (o comprador publica a demanda, os vendedores fazem ofertas), a mesma ideia do QUERO. O novo já tem `quero/demandas`, `quero/ofertas`, `quero/pedidos` e `quero/pedido-itens`.

## Totais encontrados
- Entidades: 10 (base44/entities, com User); medidas as 9 próprias.
- Páginas: 35 (src/pages). Cerca de 12 são de produto (CreateDemand, ExploreDemands, MyDemands, DemandDetail, MyOffers, SellerDashboard, Messages, Reviews, Profile, Settings, BuyCredits, Admin); o resto é marketing, apresentação, legal e autenticação (Landing, KitViral, GeradorVideos, PitchVendedor, GTMPlaybook, BibliotecaPrompts, Materiais, Demo, DesignSystem, UnitEconomics, HowItWorks, Help, Terms, Privacy, Legal, Login, Register, Mfa, ResetPassword, ForgotPassword, OAuthConsent, Referral): não migrar.
- Funções: 23 (createOffer, updateOfferStatus, createCounteroffer, respondCounteroffer, markOffersViewed, notifyMatchingSellers, notifyNewOffer, sendMessage, createReview, createReport, analyzeSystemIssue, aiNegotiationAnalysis, getMyWallet, spendCredit, updateProfile, processReferral, generateAdVideo; pagamentos Stripe: createCheckoutSession, createEscrowCheckout, createCommissionCheckout, createHighlightCheckout, stripeWebhook).
- Workflows: 2 (Notificar Vendedores Compatíveis; Notificar Nova Oferta). Regra partilhada: escapeHtml.ts.

## Leitura do resultado
- Usadas nos últimos 90 dias: 5 (Demand, Offer, Wallet, Report, Category); vazias: 4 (Message, Review, KnowledgeBase, SystemIssue). Não migrar as vazias.
- Atenção: o app está quase parado. O último registo é de 2026-10-09 (Demand, Wallet); Offer, Report e Category são de meados de setembro. Confirmar com o dono se continua em uso antes de gastar muito.
- Páginas ligadas a entidades por nome; código das páginas não lido.
- Travas lidas nos esquemas: Demand exige título, descrição, categoria, tipo (produto/serviço), condição e preço máximo; estado aberta/fechada; visibilidade pública ou só convidados; prazo final; só o dono altera ou apaga. Offer exige demanda, preço e descrição; estados pendente/vista/aceite/recusada; só a demanda e o vendedor leem a oferta; criar, alterar e apagar só por função (admin).

## Entidades (mais recente primeiro)

| Entidade | Último registo alterado | Usada nos últimos 90 dias | No TradeFlow novo | Recurso novo | Página Base44 |
|---|---|---|---|---|---|
| Demand | 2026-10-09 | sim | parcial | quero/demandas | CreateDemand.jsx, ExploreDemands.jsx, MyDemands.jsx, DemandDetail.jsx |
| Wallet | 2026-10-09 | sim | não | — | BuyCredits.jsx, Profile.jsx |
| Offer | 2026-09-14 | sim | parcial | quero/ofertas | MyOffers.jsx, SellerDashboard.jsx, DemandDetail.jsx |
| Report | 2026-09-13 | sim | não | — | Admin.jsx |
| Category | 2026-09-12 | sim | não (usa catálogo) | catalogo/produtos | CreateDemand.jsx, ExploreDemands.jsx |
| Message | vazia | não | não | — | Messages.jsx |
| Review | vazia | não | não | — | Reviews.jsx |
| KnowledgeBase | vazia | não | não | — | Help.jsx |
| SystemIssue | vazia | não | não | — | Admin.jsx |
