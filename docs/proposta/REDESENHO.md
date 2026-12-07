# Redesenho do TradeFlow — diagnóstico, proposta e plano (para aprovação)

Estado: etapas **1 e 2 aplicadas** (aprovadas em 07/12/2026). Nenhum dado foi alterado.
- Etapa 1: Início de quem acompanha a equipa (supervisor, gestor, cliente) é agora o `/`.
- Etapa 2: navegação por perfil (`src/modulos/acesso/navegacao.js`), barra inferior no telemóvel, busca rápida Ctrl+K,
  ligação "Saltar para o conteúdo", painel de qualidade movido para `/qualidade`.

## 1. Diagnóstico do projeto atual

**O que funciona e serve de referência (TradeFlow Campo)**
- Uma coluna, um passo de cada vez, uma ação por linha (check-in, levantamento, fotos, check-out).
- Funciona sem internet (fila no aparelho, envio sem duplicar) e mostra o estado do envio.

**Identidade real encontrada**
- Amarelo #FCE94F, fundo off-white #FAFAF8, grafite escuro, tipografia Bricolage Grotesque, linhas tracejadas.
- **Não existe logótipo do TradeFlow no projeto** (só o quadrado "TF" em `src/app/icon.svg`). Não inventei nenhum.
  Provisório reversível: manter o "TF" até receber o ficheiro oficial.

**Perfis reais (confirmados no código, `src/modulos/acesso/papeis.js`)**
admin (WFCR), gestor, supervisor, promotor/repositor, cliente (só leitura).
Motorista e vendedor são **funções de colaborador**, não perfis de acesso. Para o app do motorista é preciso decidir
se é um perfil novo ou um promotor com função "motorista".

**Problemas encontrados**
1. Menu igual para todos (lista de cadastros): o promotor e o supervisor não têm um início próprio.
2. Barra de topo transbordava em ecrãs de 320 px (o seletor de empresa empurrava o botão de tema). **Corrigido.**
3. `formatarDataHora` usa o fuso do aparelho: quem consulta do Brasil vê horas erradas de Luanda.
4. Fuso da operação está fixo em Luanda (UTC+1) no código; não é configurável por empresa.
5. Tabelas largas no telemóvel (sem versão em cartões).
6. Cores por empresa: só existe `cor_primaria`, que hoje não é aplicada em lado nenhum.
7. **Campanha Cowbell (fatura → vários cupões): não existe no projeto** nem nos dados baixados do Base44.
   Preciso de saber em que app do Base44 está para a migrar com a regra certa (vários cupões por fatura não é duplicado).
8. Stock não contado: a saída já é aceite e o saldo fica "Por contar" (nunca zero, nunca inventado).
   Falta uma **lista de conferência pendente** (produtos com saídas sem saldo verificado).

## 2. Proposta visual — "Linha de operação"

- **Traço de rota**: a linha tracejada da marca passa a ser a rota — liga a equipa do dia, separa secções.
- **Uma ação por ecrã**: cartão "Agora" com o próximo passo (validar, ligar a quem não entrou, fechar visitas).
- **Pulso do dia**: 4 números grandes; "—" quando não há dado (nunca 0 inventado).
- **Pendências**: linhas grandes de toque; cada número é o mesmo que a lista mostra ao abrir.
- **Estados sempre com ícone + texto** (não só cor); alvos de toque ≥ 44 px; navegação inferior no telemóvel.
- **Fuso e língua da operação**: horas mostradas em Luanda, mesmo quando se consulta de fora.
- **Internet instável**: a última resposta fica guardada no aparelho e aparece com aviso e hora.
- Tema claro e escuro; tokens novos (`--ok`, `--alerta`, `--perigo`, `--apoio`, cores por módulo).

## 3. Plano por etapa (cada uma testada e aprovada antes da seguinte)

| # | Etapa | Testes |
|---|---|---|
| 1 | ✅ Início de quem acompanha a equipa | serviço, permissões, isolamento, teclado, 320/390/1366 px, claro/escuro, sem internet |
| 2 | ✅ Casca nova: navegação por perfil (promotor → tarefas; supervisor → pendências e equipa; gestor → indicadores), barra inferior, busca rápida | permissões por perfil, leitor de ecrã |
| 3 | Aparência por empresa em Configurações: logótipo, cor principal e de apoio (validação de contraste AA), estilo, restaurar padrão, pré-visualização. Base: `docs/proposta/100_aparencia.sql` (não aplicado) | isolamento: empresa A nunca vê nem muda a B |
| 4 | Início do gestor (indicadores e decisões) e do cliente | — |
| 5 | Tabelas → cartões no telemóvel; estados de erro, vazio e carregamento unificados | todas as listas |
| 6 | Fuso configurável por empresa e datas sempre no fuso da operação | datas em Luanda vistas de outros fusos |
| 7 | Conferência de stock pendente; Cowbell (quando houver dados) | regras de duplicado por tipo |

## 4. Como reverter a etapa 2
Repor `src/components/app/casca.jsx`, `menu-lateral.jsx` e `src/app/(app)/page.jsx` da versão anterior (zip de 07/12, 01:52)
e apagar `src/modulos/acesso/navegacao.js`, `src/components/app/use-navegacao.js`, `busca-rapida.jsx`,
`src/components/inicio/pagina-inicio.jsx`, `src/app/(app)/qualidade/` e `tests/navegacao.test.js`.

## 5. Como reverter a etapa 1
Apagar `src/components/inicio/`, `src/app/(app)/proposta/`, `src/app/api/campo/inicio-supervisor/`,
`src/modulos/campo/servidor/equipa.js`, a função `proximaAcaoSupervisor` em `src/modulos/campo/regras.js`,
a linha `criarEquipa` em `src/modulos/campo/servidor/index.js`, `inicioSupervisor` em `src/lib/api.js`,
o bloco "Aparência por empresa" no fim de `globals.css` e os 2 testes no fim de `tests/campo.test.js`.
Nenhuma tabela foi criada nem alterada.
