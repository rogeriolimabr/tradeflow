import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { dataDeLuanda, escopoDoColaborador, fixarColaborador } from '../regras.js';
import { estadoDaFoto, horaDeLuanda } from '../fotos-acao.ts';

const TIPOS = [op('ENTREGA_CUPOM', 'Entrega de cupão', 'azul'), op('TROCA', 'Troca', 'verde'), op('EXECUCAO', 'Execução', 'roxo'), op('CHECKIN', 'Check-in', 'cinza')];
const ESTADOS = [op('ENVIADA', 'Enviada', 'verde'), op('PENDENTE', 'Por enviar', 'amarelo'), op('FALHOU', 'Falhou', 'vermelho'), op('POR_CLASSIFICAR', 'Por classificar', 'roxo')];
const ORIGENS = [op('ONLINE', 'Online', 'verde'), op('OFFLINE', 'Offline', 'amarelo')];
const SO_SERVIDOR = ['acao_nome', 'promotora_nome', 'promotora_user_id', 'data_local', 'hora_local', 'tentativas'];

/**
 * Foto da ação (réplica de FotoAcao / fotosAcaoCampo do Base44): ação, tipo e ficheiro obrigatórios; dia e hora de Luanda, ação e promotora
 * vêm do servidor. Sem loja (ponto) ou sem promotora fica POR_CLASSIFICAR; offline fica PENDENTE. A promotora só cria (não lê nem edita);
 * a supervisão e a gestão leem e classificam (loja, estado); o ficheiro nunca se troca; uma foto não se arquiva (regra: evidência não se apaga).
 */
export const fotosAcao = definirRecurso({
  nome: 'fotos_acao',
  rotulo: 'Fotos da ação',
  singular: 'Foto da ação',
  icone: 'camara',
  campoTitulo: 'tipo',
  ordemPadrao: '-criado_em',
  descricao: 'Evidência fotográfica das ações: cupões, trocas, execução e check-in.',
  campos: [
    { nome: 'acao_id', rotulo: 'Ação', tipo: 'ref', ref: 'acoes_campo', obrigatorio: true, lista: true, filtro: true },
    { nome: 'acao_nome', rotulo: 'Nome da ação', tipo: 'texto', max: 200, somenteLeitura: true },
    { nome: 'ponto_nome', rotulo: 'Loja', tipo: 'texto', max: 200, lista: true, filtro: true, ajuda: 'Vazio = foto órfã, por classificar.' },
    { nome: 'colaborador_id', rotulo: 'Promotora', tipo: 'ref', ref: 'colaboradores', filtro: true },
    { nome: 'promotora_nome', rotulo: 'Nome da promotora', tipo: 'texto', max: 200, somenteLeitura: true, lista: true },
    { nome: 'promotora_user_id', rotulo: 'Acesso da promotora', tipo: 'texto', max: 64, somenteLeitura: true },
    { nome: 'tipo', rotulo: 'Tipo', tipo: 'enum', opcoes: TIPOS, obrigatorio: true, lista: true, filtro: true },
    { nome: 'referencia', rotulo: 'Referência', tipo: 'texto', max: 120, ajuda: 'Número do cupão (C30-NNNN) ou id da troca.' },
    { nome: 'file_uri', rotulo: 'Ficheiro', tipo: 'texto', max: 400, obrigatorio: true },
    { nome: 'lat', rotulo: 'Latitude', tipo: 'coordenada', min: -90, max: 90 },
    { nome: 'lng', rotulo: 'Longitude', tipo: 'coordenada', min: -180, max: 180 },
    { nome: 'precisao_m', rotulo: 'Precisão do GPS (m)', tipo: 'numero', min: 0, padrao: 0 },
    { nome: 'distancia_loja_m', rotulo: 'Distância à loja (m)', tipo: 'numero', min: 0, padrao: 0 },
    { nome: 'data_local', rotulo: 'Dia', tipo: 'data', somenteLeitura: true, lista: true, filtro: true },
    { nome: 'hora_local', rotulo: 'Hora', tipo: 'texto', max: 5, somenteLeitura: true },
    { nome: 'origem', rotulo: 'Origem', tipo: 'enum', opcoes: ORIGENS, padrao: 'ONLINE' },
    { nome: 'estado', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, padrao: 'ENVIADA', lista: true, filtro: true },
    { nome: 'tentativas', rotulo: 'Tentativas', tipo: 'inteiro', min: 0, padrao: 0, somenteLeitura: true },
    { nome: 'descricao', rotulo: 'Descrição', tipo: 'texto', max: 500 },
  ],
  escopo: escopoDoColaborador,
  distribuicoes: [{ titulo: 'Fotos por estado', campo: 'estado' }],
  regras: {
    antesDeGravar(ctx) {
      const { atual, valores, final, erros, servicos, usuario } = ctx;
      const fixar = (k: string, v: string | number | null) => { valores[k] = v; final[k] = v; };
      if (atual) { // só a classificação muda: loja, estado e descrição; o resto fica como estava
        for (const k of Object.keys(valores)) if (!['ponto_nome', 'estado', 'descricao'].includes(k)) fixar(k, (atual[k] as string | number | null | undefined) ?? null);
        if (valores.ponto_nome !== undefined && String(final.ponto_nome ?? '').trim() && final.estado === 'POR_CLASSIFICAR' && !('estado' in valores)) fixar('estado', 'ENVIADA');
        return;
      }
      const e = fixarColaborador(ctx);
      if (e) { erros.colaborador_id = e; return; }
      let acao;
      try { acao = servicos.registros.obterNoEscopo(usuario, 'acoes_campo', String(final.acao_id)); } catch { erros.acao_id = 'Ação inexistente.'; return; }
      let pessoa = null;
      if (final.colaborador_id) {
        try { pessoa = servicos.registros.obterNoEscopo(usuario, 'colaboradores', String(final.colaborador_id)); } catch { pessoa = null; }
        if (!pessoa) { erros.colaborador_id = 'Pessoa inexistente.'; return; }
      }
      const agora = new Date();
      for (const k of SO_SERVIDOR) fixar(k, null);
      fixar('tentativas', 0); fixar('acao_nome', String(acao.nome ?? ''));
      fixar('promotora_nome', pessoa ? String(pessoa.nome ?? '') : null); fixar('promotora_user_id', usuario.id ?? null);
      fixar('data_local', dataDeLuanda(agora)); fixar('hora_local', horaDeLuanda(agora));
      fixar('ponto_nome', String(final.ponto_nome ?? '').trim() || null);
      fixar('estado', estadoDaFoto({ pontoNome: final.ponto_nome as string | null, promotoraNome: pessoa ? String(pessoa.nome ?? '') : null, origem: String(final.origem ?? 'ONLINE') }));
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Uma foto da ação não se arquiva.'); },
  },
});
