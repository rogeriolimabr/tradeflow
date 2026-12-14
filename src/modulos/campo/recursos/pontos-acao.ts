import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { codigoDoPonto, erroGpsPonto, erroLigacaoPonto, transicaoPontoValida } from '../pontos-acao.ts';

const num = (v: unknown) => (typeof v === 'number' ? v : v === null || v === undefined || v === '' ? null : Number(v)); // tipo-unknown: valor de formulário

/** Pontos (lojas) onde as ações acontecem (réplica de PontoAcao). Só a gestão grava; código único por empresa. */
export const pontosAcao = definirRecurso({
  nome: 'pontos_acao',
  rotulo: 'Pontos das ações',
  singular: 'Ponto',
  icone: 'mapa',
  campoTitulo: 'nome',
  ordemPadrao: 'nome',
  descricao: 'Lojas e outros locais onde as ações decorrem, com código e GPS.',
  campos: [
    { nome: 'nome', rotulo: 'Nome', tipo: 'texto', max: 200, obrigatorio: true, lista: true },
    { nome: 'codigo', rotulo: 'Código', tipo: 'texto', max: 40, obrigatorio: true, lista: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: [op('LOJA', 'Loja'), op('OUTRO', 'Outro')], padrao: 'LOJA', lista: true, filtro: true },
    { nome: 'cidade', rotulo: 'Cidade', tipo: 'texto', max: 120, lista: true, filtro: true },
    { nome: 'endereco', rotulo: 'Endereço', tipo: 'texto', max: 300 },
    { nome: 'latitude', rotulo: 'Latitude', tipo: 'coordenada', min: -90, max: 90 },
    { nome: 'longitude', rotulo: 'Longitude', tipo: 'coordenada', min: -180, max: 180 },
    { nome: 'gps_confirmado', rotulo: 'GPS confirmado', tipo: 'booleano', padrao: false },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('ATIVO', 'Ativo', 'verde'), op('INATIVO', 'Inativo', 'cinza')], padrao: 'ATIVO', lista: true, filtro: true },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'texto', max: 1000 },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario }) {
      const cod = codigoDoPonto(String(final.codigo ?? ''));
      if (!cod) { erros.codigo = 'Indique o código do ponto.'; return; }
      valores.codigo = cod; final.codigo = cod;
      const empresa = String(atual?.empresa_id ?? usuario.empresa_id ?? '');
      if (servicos.store.todos('pontos_acao').some((r) => r.id !== atual?.id && !r.arquivado && r.empresa_id === empresa && r.codigo === cod)) erros.codigo = 'Já existe um ponto com este código.';
      const e = erroGpsPonto({ latitude: num(final.latitude), longitude: num(final.longitude), confirmado: final.gps_confirmado === true || final.gps_confirmado === 1 });
      if (e) erros.latitude = e;
    },
  },
});

/** Ligação de um ponto a uma ação (réplica de AcaoPonto): uma por ação e ponto; o nome do ponto vem do servidor; o estado só avança. */
export const acaoPontos = definirRecurso({
  nome: 'acao_pontos',
  rotulo: 'Pontos por ação',
  singular: 'Ponto da ação',
  icone: 'mapa',
  campoTitulo: 'ponto_nome',
  ordemPadrao: '-criado_em',
  descricao: 'Em que pontos cada ação decorre, com equipa e horário.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'ponto_id', rotulo: 'Ponto', tipo: 'ref', ref: 'pontos_acao', obrigatorio: true, lista: true, filtro: true },
    { nome: 'ponto_nome', rotulo: 'Nome do ponto', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('PLANEADO', 'Planeado', 'azul'), op('ATIVO', 'Ativo', 'verde'), op('CONCLUIDO', 'Concluído', 'cinza'), op('CANCELADO', 'Cancelado', 'vermelho')], padrao: 'PLANEADO', lista: true, filtro: true },
    { nome: 'promotora_id', rotulo: 'Promotora', tipo: 'ref', ref: 'colaboradores', filtro: true },
    { nome: 'promotora_nome', rotulo: 'Nome da promotora', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'supervisor_id', rotulo: 'Supervisor', tipo: 'ref', ref: 'colaboradores' },
    { nome: 'supervisor_nome', rotulo: 'Nome do supervisor', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'horario_inicio', rotulo: 'Início (HH:MM)', tipo: 'texto', max: 5 },
    { nome: 'horario_fim', rotulo: 'Fim (HH:MM)', tipo: 'texto', max: 5 },
    { nome: 'data_inicio', rotulo: 'Data de início', tipo: 'data' },
    { nome: 'data_fim', rotulo: 'Data de fim', tipo: 'data' },
    { nome: 'observacoes', rotulo: 'Observações', tipo: 'texto', max: 1000 },
  ],
  regras: {
    antesDeGravar({ atual, valores, final, erros, servicos, usuario }) {
      const fixar = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      if (atual && (final.acao_id !== atual.acao_id || final.ponto_id !== atual.ponto_id)) { erros.ponto_id = 'A ação e o ponto não se alteram: arquive e crie outra ligação.'; return; }
      try { servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      let ponto;
      try { ponto = servicos.registros.obterNoEscopo(usuario, 'pontos_acao', String(final.ponto_id)); } catch { erros.ponto_id = 'Ponto inexistente.'; return; }
      if (atual && !transicaoPontoValida(String(atual.status), String(final.status))) { erros.status = 'O estado só avança (planeado → ativo → concluído) ou cancela.'; return; }
      const e = erroLigacaoPonto({ horarioInicio: final.horario_inicio as string | null, horarioFim: final.horario_fim as string | null,
        dataInicio: final.data_inicio as string | null, dataFim: final.data_fim as string | null, pontoAtivo: atual ? true : ponto.status === 'ATIVO' });
      if (e) { erros[e.campo] = e.erro; return; }
      const empresa = String(atual?.empresa_id ?? usuario.empresa_id ?? '');
      if (servicos.store.todos('acao_pontos').some((r) => r.id !== atual?.id && !r.arquivado && r.empresa_id === empresa && r.acao_id === final.acao_id && r.ponto_id === final.ponto_id)) { erros.ponto_id = 'Este ponto já está ligado a esta ação.'; return; }
      fixar('ponto_nome', String(ponto.nome ?? ''));
      for (const [id, nome] of [['promotora_id', 'promotora_nome'], ['supervisor_id', 'supervisor_nome']] as const) {
        if (!final[id]) { fixar(nome, null); continue; }
        try { fixar(nome, String(servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final[id])).nome ?? '')); } catch { erros[id] = 'Pessoa inexistente.'; }
      }
    },
  },
});
