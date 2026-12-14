import { definirRecurso } from '../../../nucleo/definir.ts';

const CALCULADOS = ['pedido_id', 'entrega_numero', 'cliente_nome', 'conta_contratante_id', 'registado_por', 'registado_em'];
const MAX_FOTOS = 12;

/**
 * Checklist e fotos da entrega (réplica de ChecklistEntrega / checklistEntregaOlive): `RECECAO` (carregamento no armazém) ou
 * `ENTREGA` (ato no cliente). Pedido, número, cliente, conta, quem registou e quando vêm do servidor; o `request_id` evita
 * duplicar o reenvio; depois de registado não se altera (é prova). Não muda o estado da entrega nem o stock.
 */
export const kubukaChecklistsEntrega = definirRecurso({
  nome: 'kubuka_checklists_entrega',
  rotulo: 'Checklists de entrega',
  singular: 'Checklist de entrega',
  icone: 'caminhao',
  campoTitulo: 'entrega_numero',
  ordemPadrao: '-registado_em',
  descricao: 'Prova da receção no armazém e da entrega ao cliente (checklist, fotos e posição). Não se altera depois de registada.',
  campos: [
    { nome: 'entrega_id', rotulo: 'Entrega', tipo: 'ref', ref: 'kubuka_entregas', obrigatorio: true, lista: true, filtro: true },
    { nome: 'tipo', rotulo: 'Momento', tipo: 'enum', opcoes: [{ valor: 'RECECAO', rotulo: 'Receção (carregamento)', cor: 'azul' }, { valor: 'ENTREGA', rotulo: 'Entrega ao cliente', cor: 'verde' }], obrigatorio: true, lista: true, filtro: true },
    { nome: 'checklist_json', rotulo: 'Checklist (JSON)', tipo: 'textoLongo', max: 8000, ajuda: 'Objeto JSON com os itens verificados.' },
    { nome: 'fotos_uri', rotulo: 'Fotos (uma por linha)', tipo: 'textoLongo', max: 6000, ajuda: `Até ${MAX_FOTOS} fotos.` },
    { nome: 'latitude', rotulo: 'Latitude', tipo: 'coordenada', min: -90, max: 90 },
    { nome: 'longitude', rotulo: 'Longitude', tipo: 'coordenada', min: -180, max: 180 },
    { nome: 'request_id', rotulo: 'Identificador do pedido', tipo: 'texto', obrigatorio: true, max: 80, ajuda: 'Evita duplicar o mesmo registo ao reenviar.' },
    { nome: 'pedido_id', rotulo: 'Pedido', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'entrega_numero', rotulo: 'Entrega nº', tipo: 'texto', somenteLeitura: true, max: 40, lista: true, busca: true },
    { nome: 'cliente_nome', rotulo: 'Cliente', tipo: 'texto', somenteLeitura: true, max: 200, lista: true, busca: true },
    { nome: 'conta_contratante_id', rotulo: 'Conta contratante', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'registado_por', rotulo: 'Registado por', tipo: 'texto', somenteLeitura: true, max: 80 },
    { nome: 'registado_em', rotulo: 'Registado em', tipo: 'dataHora', somenteLeitura: true, lista: true },
  ],
  regras: {
    antesDeGravar({ atual, final, valores, erros, servicos, usuario }) {
      if (atual) { erros.entrega_id = 'Um checklist registado não se altera.'; return; }
      const empresa = final.empresa_id ?? usuario.empresa_id ?? null;
      const { store } = servicos;
      for (const k of CALCULADOS) delete valores[k];
      const entrega = final.entrega_id ? store.obter('kubuka_entregas', String(final.entrega_id)) : null;
      if (!entrega) erros.entrega_id = 'Entrega não encontrada.';
      else if (empresa && entrega.empresa_id && entrega.empresa_id !== empresa) erros.entrega_id = 'A entrega é de outra empresa.';
      if (final.checklist_json) {
        let ok = false;
        try { const o: unknown = JSON.parse(String(final.checklist_json)); ok = typeof o === 'object' && o !== null && !Array.isArray(o); } catch { ok = false; } // tipo-unknown: JSON lido de texto
        if (!ok) erros.checklist_json = 'O checklist tem de ser um objeto JSON.';
      }
      if (final.fotos_uri) {
        const n = String(final.fotos_uri).split('\n').map((l) => l.trim()).filter(Boolean).length;
        if (n > MAX_FOTOS) erros.fotos_uri = `No máximo ${MAX_FOTOS} fotos.`;
      }
      const temLat = final.latitude !== undefined && final.latitude !== null && final.latitude !== '';
      const temLng = final.longitude !== undefined && final.longitude !== null && final.longitude !== '';
      if (temLat !== temLng) erros.latitude = 'Indique latitude e longitude juntas.';
      if (final.request_id && store.todos('kubuka_checklists_entrega').some((c) => c.empresa_id === empresa && c.request_id === final.request_id)) {
        erros.request_id = 'Este pedido já foi registado.';
      }
      if (Object.keys(erros).length || !entrega) return;
      const set = (k: string, v: string | null) => { valores[k] = v; final[k] = v; };
      set('pedido_id', entrega.pedido_id ? String(entrega.pedido_id) : null);
      set('entrega_numero', entrega.numero ? String(entrega.numero) : null);
      set('cliente_nome', entrega.cliente_id ? String(store.obter('crm_clientes', String(entrega.cliente_id))?.nome ?? '') || null : null);
      set('conta_contratante_id', entrega.conta_contratante_id ? String(entrega.conta_contratante_id) : null);
      set('registado_por', String(usuario.id));
      set('registado_em', new Date().toISOString());
    },
    antesDeArquivar({ falhar }) { falhar(422, 'Um checklist de entrega é prova: não se arquiva.'); },
  },
});
