import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { CANAIS_PUBLICACAO_PADRAO, mesmaEmpresa, validarInfluencers, verificarLigado } from '../marketing.ts';

/** Lista guardada como texto separado por vírgulas (como modulos_visiveis das contas). */
// tipo-unknown: valor vindo do formulário, ainda não validado
const idsDe = (v: unknown): string[] => [...new Set(String(v ?? '').split(',').map((s) => s.trim()).filter(Boolean))];

const KZ_MAX = 1_000_000_000;
const AMBIENTE = [
  { nome: 'is_teste', rotulo: 'Ambiente de teste', tipo: 'booleano', padrao: false, lista: true, filtro: true },
  { nome: 'conta_contratante_id', rotulo: 'Conta contratante', tipo: 'ref', ref: 'contas_contratantes', filtro: true },
] as const;

type Alvo = { teste: boolean; contaId: string };
/** Ambiente do registo: em teste a conta (se houver) tem de ser de teste; em real não pode ser de teste (contexto do marketingOlive). */
// tipo-unknown: valores do registo ainda não normalizados (final) e conta lida do armazenamento
function ambienteDe(final: Record<string, unknown>, conta: { id: string; is_teste?: unknown } | null): { ok: true; alvo: Alvo } | { ok: false; motivo: string } {
  const teste = final.is_teste === true;
  const id = vazio(final.conta_contratante_id) ? '' : String(final.conta_contratante_id);
  if (id && !conta) return { ok: false, motivo: 'Conta contratante não encontrada.' };
  if (id && teste && conta?.is_teste !== true) return { ok: false, motivo: 'Em ambiente de teste a conta contratante tem de ser de teste.' };
  if (id && !teste && conta?.is_teste === true) return { ok: false, motivo: 'Conta de teste só em ambiente de teste.' };
  return { ok: true, alvo: { teste, contaId: id } };
}

/**
 * Influencer (réplica de Influencer/marketingOlive do Base44). Só a administração gere marketing. Nome obrigatório,
 * fee em Kz inteiros ≥ 0, ambiente (teste/real) e conta contratante coerentes. O ambiente e a conta não mudam depois de criado.
 */
export const crmInfluencers = definirRecurso({
  nome: 'crm_influencers',
  rotulo: 'Influenciadores',
  singular: 'Influenciador',
  icone: 'pessoas',
  campoTitulo: 'nome',
  ordemPadrao: 'nome',
  descricao: 'Influenciadores do marketing, com fee acordado em Kz inteiros. Só a administração gere.',
  campos: [
    { nome: 'nome', rotulo: 'Nome', tipo: 'texto', obrigatorio: true, max: 120, lista: true, busca: true },
    { nome: 'contacto', rotulo: 'Contacto', tipo: 'texto', max: 60 },
    { nome: 'email', rotulo: 'E-mail', tipo: 'texto', max: 120 },
    { nome: 'canais', rotulo: 'Canais (separados por vírgula)', tipo: 'texto', max: 200 },
    { nome: 'fee_acordado', rotulo: 'Fee acordado (Kz)', tipo: 'inteiro', min: 0, max: KZ_MAX, padrao: 0, lista: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('ATIVO', 'Ativo', 'verde'), op('INATIVO', 'Inativo', 'cinza')], padrao: 'ATIVO', lista: true, filtro: true },
    ...AMBIENTE,
  ],
  distribuicoes: [{ titulo: 'Influenciadores por estado', campo: 'status' }],
  regras: {
    antesDeGravar({ atual, final, valores, erros, servicos }) {
      if (atual) {
        for (const k of ['is_teste', 'conta_contratante_id'] as const) {
          if (k in valores && (valores[k] ?? null) !== (atual[k] ?? null) && !(vazio(valores[k]) && vazio(atual[k]))) erros[k] = 'O ambiente e a conta não mudam depois de criado.';
        }
        return;
      }
      const conta = vazio(final.conta_contratante_id) ? null : servicos.store.obter('contas_contratantes', String(final.conta_contratante_id));
      const r = ambienteDe(final, conta);
      if (!r.ok) erros.conta_contratante_id = r.motivo;
    },
    depois({ acao, atual, registro, usuario, servicos }) {
      if (acao === 'editar' && atual) servicos.crm.auditarEdicao(usuario, { entidade: 'Influencer', atual, registro });
    },
  },
});

/**
 * Campanha (réplica de Campanha/marketingOlive). Orçamento previsto em Kz inteiros; o executado nasce 0 e é só do servidor.
 * Os influenciadores têm de existir e ser do mesmo ambiente e da mesma conta (404 → erro, 400 outro ambiente, 403 outra conta).
 */
export const crmCampanhas = definirRecurso({
  nome: 'crm_campanhas',
  rotulo: 'Campanhas de marketing',
  singular: 'Campanha',
  icone: 'campanha',
  campoTitulo: 'nome',
  ordemPadrao: '-criado_em',
  descricao: 'Campanhas de marketing: orçamento previsto, influenciadores e estado. Só a administração gere.',
  campos: [
    { nome: 'nome', rotulo: 'Nome', tipo: 'texto', obrigatorio: true, max: 120, lista: true, busca: true },
    { nome: 'orcamento_previsto', rotulo: 'Orçamento previsto (Kz)', tipo: 'inteiro', min: 0, max: KZ_MAX, padrao: 0, lista: true },
    { nome: 'orcamento_executado', rotulo: 'Orçamento executado (Kz)', tipo: 'inteiro', min: 0, max: KZ_MAX, padrao: 0, somenteLeitura: true, lista: true },
    { nome: 'influencer_ids', rotulo: 'Influenciadores (ids separados por vírgula)', tipo: 'texto', max: 1000 },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('RASCUNHO', 'Rascunho', 'cinza'), op('ATIVA', 'Ativa', 'verde'), op('CONCLUIDA', 'Concluída', 'azul'), op('CANCELADA', 'Cancelada', 'vermelho')], padrao: 'RASCUNHO', lista: true, filtro: true },
    ...AMBIENTE,
  ],
  distribuicoes: [{ titulo: 'Campanhas por estado', campo: 'status' }],
  regras: {
    antesDeGravar({ atual, final, valores, erros, servicos, falhar }) {
      // O executado é só do servidor: nasce 0 e o cliente não o muda.
      const fixo = atual ? Number(atual.orcamento_executado ?? 0) : 0;
      valores.orcamento_executado = fixo; final.orcamento_executado = fixo;
      if (atual) {
        for (const k of ['is_teste', 'conta_contratante_id'] as const) {
          if (k in valores && (valores[k] ?? null) !== (atual[k] ?? null) && !(vazio(valores[k]) && vazio(atual[k]))) erros[k] = 'O ambiente e a conta não mudam depois de criada.';
        }
      }
      const conta = vazio(final.conta_contratante_id) ? null : servicos.store.obter('contas_contratantes', String(final.conta_contratante_id));
      const amb = ambienteDe(final, conta);
      if (!amb.ok) { erros.conta_contratante_id = amb.motivo; return; }
      const ids = idsDe(final.influencer_ids);
      if (!ids.length) return;
      const existentes = servicos.store.todos('crm_influencers').filter((i) => !i.arquivado).map((i) => ({ id: String(i.id), is_teste: i.is_teste === true, conta_contratante_id: i.conta_contratante_id == null ? null : String(i.conta_contratante_id) }));
      const r = validarInfluencers(amb.alvo, ids, existentes);
      if (!r.ok) falhar(r.status === 404 ? 422 : r.status, r.motivo);
      final.influencer_ids = ids.join(','); valores.influencer_ids = ids.join(',');
    },
    depois({ acao, atual, registro, usuario, servicos }) {
      if (acao === 'editar' && atual) servicos.crm.auditarEdicao(usuario, { entidade: 'Campanha', atual, registro });
    },
  },
});

/**
 * Publicação (réplica de Publicacao/marketingOlive). Pertence a uma campanha; o ambiente e a conta vêm dela (do servidor).
 * O influenciador, se indicado, tem de ser do mesmo âmbito e a publicação nasce não aprovada; a aprovação só muda pela ação `aprovar`.
 */
export const crmPublicacoes = definirRecurso({
  nome: 'crm_publicacoes',
  rotulo: 'Publicações de marketing',
  singular: 'Publicação',
  icone: 'campanha',
  campoTitulo: 'canal',
  ordemPadrao: '-criado_em',
  descricao: 'Publicações planeadas de cada campanha, com aprovação. Só a administração gere.',
  campos: [
    { nome: 'campanha_id', rotulo: 'Campanha', tipo: 'ref', ref: 'crm_campanhas', obrigatorio: true, lista: true, filtro: true },
    { nome: 'influencer_id', rotulo: 'Influenciador', tipo: 'ref', ref: 'crm_influencers', lista: true },
    { nome: 'canal', rotulo: 'Canal', tipo: 'texto', max: 60, padrao: CANAIS_PUBLICACAO_PADRAO, lista: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: [op('PLANEADA', 'Planeada', 'cinza'), op('PUBLICADA', 'Publicada', 'verde'), op('CANCELADA', 'Cancelada', 'vermelho')], padrao: 'PLANEADA', lista: true, filtro: true },
    { nome: 'aprovada', rotulo: 'Aprovada', tipo: 'booleano', padrao: false, somenteLeitura: true, lista: true, filtro: true },
    { nome: 'is_teste', rotulo: 'Ambiente de teste', tipo: 'booleano', padrao: false, somenteLeitura: true, filtro: true },
    { nome: 'conta_contratante_id', rotulo: 'Conta contratante', tipo: 'ref', ref: 'contas_contratantes', somenteLeitura: true },
  ],
  distribuicoes: [{ titulo: 'Publicações por estado', campo: 'status' }],
  regras: {
    antesDeGravar({ atual, final, valores, erros, servicos, falhar }) {
      const fixar = (k: string, v: string | boolean | null) => { valores[k] = v; final[k] = v; };
      if (atual) {
        if ('campanha_id' in valores && valores.campanha_id !== atual.campanha_id) erros.campanha_id = 'A campanha da publicação não muda.';
        // aprovada, ambiente e conta são do servidor
        for (const k of ['aprovada', 'is_teste', 'conta_contratante_id'] as const) fixar(k, (atual[k] ?? null) as string | boolean | null);
      }
      const campanha = vazio(final.campanha_id) ? null : servicos.store.obter('crm_campanhas', String(final.campanha_id));
      const alvo = { teste: campanha?.is_teste === true, contaId: campanha?.conta_contratante_id == null ? '' : String(campanha.conta_contratante_id) };
      const c = verificarLigado(alvo, campanha ? { id: String(campanha.id), is_teste: campanha.is_teste === true, conta_contratante_id: alvo.contaId || null } : null, 'Campanha');
      if (!c.ok) return falhar(c.status === 404 ? 422 : c.status, c.motivo);
      if (!atual) { fixar('aprovada', false); fixar('is_teste', alvo.teste); fixar('conta_contratante_id', alvo.contaId || null); }
      if (!vazio(final.influencer_id)) {
        const inf = servicos.store.obter('crm_influencers', String(final.influencer_id));
        const r = verificarLigado(alvo, inf ? { id: String(inf.id), is_teste: inf.is_teste === true, conta_contratante_id: inf.conta_contratante_id == null ? null : String(inf.conta_contratante_id) } : null, 'Influencer');
        if (!r.ok) return falhar(r.status === 404 ? 422 : r.status, r.motivo);
        if (!mesmaEmpresa({ conta_contratante_id: inf?.conta_contratante_id as string | null | undefined }, { conta_contratante_id: campanha?.conta_contratante_id as string | null | undefined })) falhar(403, 'Publicação e influencer têm de ser da mesma empresa.');
      }
    },
    depois({ acao, atual, registro, usuario, servicos }) {
      if (acao === 'editar' && atual) servicos.crm.auditarEdicao(usuario, { entidade: 'Publicacao', atual, registro });
    },
  },
  acoes: [
    { chave: 'aprovar', rotulo: 'Aprovar publicação', icone: 'acao', permissao: 'editar',
      visivel: (r) => !r.arquivado && r.aprovada !== true && r.status !== 'CANCELADA',
      executar: ({ registro, usuario, servicos }) => {
        if (registro.status === 'CANCELADA') throw Object.assign(new Error('Publicação cancelada não se aprova.'), { status: 422 });
        if (registro.aprovada === true) throw Object.assign(new Error('A publicação já está aprovada.'), { status: 409 });
        return servicos.registros.atualizar(usuario, 'crm_publicacoes', String(registro.id), {}, { porServico: true, definir: { aprovada: true } });
      } },
  ],
});
