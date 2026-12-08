import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import type { Registro } from '../../../nucleo/tipos.ts';
import { veEquipa } from '../regras.js';

const TIPOS = [op('VENCIMENTO', 'Vencimento', 'amarelo'), op('AVISO_GERAL', 'Aviso geral', 'azul'), op('AVISO_EMPRESA', 'Aviso da empresa', 'azul'), op('PROCEDIMENTO', 'Procedimento', 'cinza'), op('ATA_PRESENCA', 'Ata de presença', 'cinza'), op('URGENTE', 'Urgente', 'vermelho')];

/** Aviso ainda válido para quem não é equipa: ativo e não expirado. */
export const avisoVisivel = (r: Registro, agora = new Date().toISOString()) =>
  !!r.ativo && (vazio(r.data_expiracao) || String(r.data_expiracao) > agora);

/**
 * Avisos de atenção (réplica de AvisoAtencao do Base44): comunicados da gestão ao campo; o urgente bloqueia a app até assinar.
 * Só a gestão cria; quem não vê a equipa só vê avisos ativos e não expirados. O total de assinaturas é do servidor.
 */
export const avisosAtencao = definirRecurso({
  nome: 'avisos_atencao',
  rotulo: 'Avisos de atenção',
  singular: 'Aviso',
  icone: 'alerta',
  campoTitulo: 'titulo',
  ordemPadrao: '-criado_em',
  descricao: 'Comunicados da gestão para a equipa de campo. O aviso urgente bloqueia a app até ser assinado.',
  campos: [
    { nome: 'titulo', rotulo: 'Título', tipo: 'texto', max: 200, obrigatorio: true, lista: true, busca: true },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'texto', max: 4000 },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPOS, obrigatorio: true, padrao: 'AVISO_GERAL', lista: true, filtro: true },
    { nome: 'cliente_nome', rotulo: 'Cliente (vazio = todos)', tipo: 'texto', max: 200, lista: true },
    { nome: 'urgente', rotulo: 'Urgente (bloqueia até assinar)', tipo: 'booleano', padrao: false, lista: true, filtro: true, ajuda: 'O tipo Urgente liga isto sozinho.' },
    { nome: 'ativo', rotulo: 'Ativo', tipo: 'booleano', padrao: true, lista: true, filtro: true },
    { nome: 'link_rota', rotulo: 'Rota depois de assinar', tipo: 'texto', max: 200, ajuda: 'Caminho interno, começa por /.' },
    { nome: 'link_label', rotulo: 'Texto do botão', tipo: 'texto', max: 60 },
    { nome: 'vencimento_id', rotulo: 'Vencimento ligado', tipo: 'ref', ref: 'vencimentos', ajuda: 'Obrigatório no tipo Vencimento.' },
    { nome: 'cor_acento', rotulo: 'Cor de destaque', tipo: 'texto', max: 7, padrao: '#E30613' },
    { nome: 'data_expiracao', rotulo: 'Expira em', tipo: 'texto', max: 40, lista: true, ajuda: 'Data e hora ISO; vazio = não expira.' },
    { nome: 'total_assinaturas', rotulo: 'Assinaturas', tipo: 'inteiro', min: 0, somenteLeitura: true, padrao: 0, lista: true },
  ],
  escopo: (r, { pode }) => veEquipa(pode) || avisoVisivel(r),
  pendencias: [{ chave: 'urgentes', rotulo: 'Avisos urgentes ativos', teste: (r) => !!r.urgente && avisoVisivel(r) }],
  distribuicoes: [{ titulo: 'Avisos por tipo', campo: 'tipo' }],
  regras: {
    antesDeGravar({ atual, valores, final, erros }) {
      // Assinaturas: contador do servidor, nunca do pedido.
      const assinaturas = Number(atual?.total_assinaturas ?? 0);
      valores.total_assinaturas = assinaturas; final.total_assinaturas = assinaturas;
      if (final.tipo === 'URGENTE') { valores.urgente = true; final.urgente = true; }
      if (final.tipo === 'VENCIMENTO' && vazio(final.vencimento_id)) erros.vencimento_id = 'Escolha o vencimento deste aviso.';
      if (!vazio(final.link_rota) && !/^\/(?!\/)/.test(String(final.link_rota))) erros.link_rota = 'Use um caminho interno que comece por /.';
      if (!/^#[0-9A-Fa-f]{6}$/.test(String(final.cor_acento ?? '#E30613'))) erros.cor_acento = 'Cor em hexadecimal, por exemplo #E30613.';
      if (!vazio(final.data_expiracao)) {
        const t = Date.parse(String(final.data_expiracao));
        if (Number.isNaN(t)) erros.data_expiracao = 'Data e hora inválidas.';
        else if (!atual && t <= Date.now()) erros.data_expiracao = 'A expiração tem de ser no futuro.';
      }
    },
  },
});
