# TradeFlow 2.0 — Principal, Campo, CRM, KubuKa e QUERO

TradeFlow fora do Base44, um só ecossistema e uma só base de dados: Principal (cadastros, ocorrências, relatórios),
**TradeFlow Campo** (offline-first), **CRM**, **KubuKa** (stock e entregas) e **QUERO** (pedidos). Next.js 16 + React 19 + Tailwind CSS v4 + shadcn/ui.
Roda no **Termux** (Android 64 bits), sem servidor externo e sem custo mensal.

## Instalar no Termux

1. Instale o **Termux pelo F-Droid** (a versão da Play Store está desatualizada).
2. Copie esta pasta para o telemóvel, por exemplo:
   ```
   termux-setup-storage
   cp -r /sdcard/Download/tradeflow ~/tradeflow
   cd ~/tradeflow
   ```
3. Instale e compile (só na primeira vez, demora alguns minutos):
   ```
   bash instalar-termux.sh
   ```
4. Inicie:
   ```
   termux-wake-lock   # impede o Android de parar o servidor
   npm start
   ```
5. Abra `http://localhost:3000` no navegador do telemóvel. Na **primeira** execução o terminal
   mostra o e-mail e a senha temporária do administrador (também ficam em `data/PRIMEIRO-ACESSO.txt`).
   Troque a senha e apague esse ficheiro.

Outros aparelhos na mesma rede Wi-Fi abrem `http://IP-DO-TELEMÓVEL:3000`. O IP aparece quando o servidor arranca.
O botão "Usar a minha localização" (GPS das lojas) só funciona em `http://localhost` ou em HTTPS.

## O que já está pronto

| Cadastro | Destaques |
|---|---|
| Empresas | Clientes do TradeFlow; cada empresa só vê os próprios dados |
| Equipes | Supervisor, meta de visitas, cor |
| Colaboradores | **Um só cadastro** para promotores, repositores, supervisores, coordenadores e gestores |
| Lojas | GPS com raio de check-in, promotor/supervisor, classificação A–D, meta em Kz |
| Marcas e Produtos | EAN com verificação do dígito, produtos do campo entram como "pendentes" |
| Usuários | Papéis admin / gestor / supervisor / promotor / cliente, senha temporária, redefinir senha |
| Painel | Qualidade dos dados, pendências clicáveis, possíveis duplicados, atividade recente |
| Histórico | Quem alterou o quê, campo a campo |
| Planilhas | Exportar CSV (abre no Excel) e importar com **simulação antes de gravar** |
| **Campo** (telemóvel) | Menu "Trabalho de campo": ponto, roteiro do dia, check-in com GPS (fora do raio só com motivo), levantamento de produtos, 6 fotos por visita, check-out. **Funciona sem internet** e envia sozinho quando a rede volta, sem duplicar |
| Ocorrências | Ruptura/validade no levantamento abre ocorrência sozinha; a repetição soma no contador (nunca duplica). Fluxo aberta → atribuída → evidência → validação → encerrada |
| Relatório de execução | Visitas, check-in no raio, ruptura, ocorrências, ponto e vendas QUERO por período, por promotor e por loja |
| CRM | Clientes únicos por telefone/NIF/código, condições de pagamento, oportunidades, histórico automático (pedidos, entregas) |
| QUERO | Pedido completo numa chamada (`POST /api/quero/pedidos`): reutiliza cliente e produto, recusa produto fora do catálogo, baixa stock, cria entrega, regista no CRM |
| KubuKa | Viaturas, motoristas, armazéns, livro de movimentos (saldo nunca inventado: "Por contar" até haver abertura), entregas com saída/entrega/recusa/cancelamento |
| Roteiros, Visitas, Levantamentos, Fotos, Ponto | Para supervisor e gestor: listas, filtros, pendências (fora do raio, sem check-out, rupturas, faltas), exportação |

Segurança: senhas com scrypt, sessão em cookie HttpOnly, proteção CSRF, bloqueio após tentativas
falhadas, isolamento por empresa em todas as consultas, controlo de versão (duas pessoas a editar o
mesmo registro não se sobrescrevem), nada se apaga sem antes arquivar.

## O que foi limpo em relação ao Base44

- `Cliente` + `EmpresaCliente` → **empresas**. `Colaborador` + `Supervisor` + `Repositor` + `Promotora` → **colaboradores**.
- `cliente_id` / `empresa_id` / `empresa_atual_id` → um único `empresa_id`.
- Nomes copiados (`cliente_nome`, `supervisor_nome`…) removidos: guardam-se ids e o sistema mostra o nome atual.
- Status "Ativo/ATIVO/Activo/ACTIVO" → um valor por cadastro.
- Amostra: 6 empresas, 63 lojas, 69 colaboradores, 7 equipes, 31 marcas e 156 produtos lidos do TradeFlow
  atual (só leitura). 44 produtos sem empresa válida ou repetidos ficaram de fora; marcas com grafias
  diferentes ("ALIMO"/"Alimo") foram unificadas; supervisores ligados aos colaboradores certos.

## App para o terreno (Android)

Promotores, motoristas e vendedores usam a app nativa (Capacitor) com os mesmos ecrãs e o trabalho do dia
guardado no telemóvel. Escritório, supervisão e clientes usam o site na Vercel. Ver `movel/README.md`.

## Segurança e TypeScript

Segurança primeiro: ciclo de desenvolvimento seguro em `docs/SEGURANCA.md` e auditoria diária (`npm run auditoria`,
relatórios em `docs/auditorias/`). Código em TypeScript estrito com Zod (migração gradual; ver `docs/ARQUITETURA.md`).

## Comandos

```
npm start              # produção (depois de npm run build)
npm run dev            # desenvolvimento
npm run verificar      # regras + testes + build (obrigatório antes de entregar qualquer mudança)
npm run amostra        # recarrega a amostra (servidor parado)
npm run importar-base44  # traz o histórico de campo e o catálogo completo do Base44 (servidor parado; pode repetir)
npm run redefinir-admin
```

## Histórico do Base44 (já baixado, só leitura)

`seed/base44/` tem o que estava no Base44 em 07/12/2026: 1.426 produtos, 1.549 visitas, 17.532 levantamentos,
4.168 fotos, 2.240 registos de ponto, os 12 roteiros ativos, 4.677 ocorrências e, em `seed/base44/crm/`, a conta real
do TradeFlow CRM (Olive Oil: 130 clientes, 19 produtos, 44 pedidos, 37 entregas, 4 oportunidades). Contas de teste e os dados
de demonstração do KubuKa não entram (ficam registados). Depois de `npm run amostra`, corra
`npm run importar-base44`. O que não foi possível ligar (pessoas que já não estão no cadastro, produtos sem
empresa) fica guardado com o motivo na tabela `origem_externa` — nada se perde e nada se duplica.
As fotos antigas continuam no servidor do Base44: o TradeFlow guarda o endereço de cada uma.

Stock da Olive Oil: o saldo de abertura é o "stock disponível" que o CRM mostrava em 07/12/2026 (o histórico de saídas
fica guardado mas não volta a baixar). Em 12 produtos esse número não bate com "stock inicial − saídas + devoluções":
veja `docs/STOCK-OLIVE.md`, confirme com uma contagem física e corrija com um movimento de ajuste — o sistema nunca inventa a diferença.

## Dados e cópias

Tudo fica numa base SQLite: `data/tradeflow.db` (precisa do Node 22.13 ou mais recente; o instalador confere).
Há cópia automática diária em `data/backups/AAAA-MM-DD/` (últimos 7 dias).
Para guardar fora do telemóvel: `cp -r data/backups /sdcard/Download/tradeflow-backup`.
Quem já usava a versão com ficheiros JSON não precisa fazer nada: no primeiro arranque os dados são
migrados sozinhos e os ficheiros antigos ficam guardados em `data/backups/json-antes-sqlite-*`.

## Arquitetura

- `src/nucleo/` — motor genérico (validação, permissões, gravação, auditoria, painel, planilhas). Não conhece nenhum cadastro.
- `src/modulos/` — regras de negócio, um módulo por pasta: **Organização**, **Pontos de venda**, **Catálogo**, **Campo**, **Acesso**.
  CRM, QUERO, KUBUKA e Campo entram como módulos novos (uma pasta + uma linha em `src/modulos/index.js`).
- `src/components/` — interface 100% reutilizável, montada a partir das declarações dos módulos.

Detalhes e receitas em `docs/ARQUITETURA.md`.

## Regras permanentes

`docs/REGRAS-PERMANENTES.md` é **imutável**: nem pessoas nem IAs podem alterá-lo. Está trancado por
impressão digital em `scripts/guardiao-regras.js`; qualquer alteração faz `npm run verificar` falhar.
Quem mexer no código segue também o `AGENTS.md`.
