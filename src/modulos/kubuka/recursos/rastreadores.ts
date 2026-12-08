import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';

/**
 * Rastreador GPS (réplica de Rastreador do Base44): IMEI único no sistema, modelo obrigatório, bateria 0–100 %,
 * no máximo um rastreador por viatura (a viatura tem de existir na mesma empresa). Só gestão cria e altera.
 */
export const kubukaRastreadores = definirRecurso({
  nome: 'kubuka_rastreadores',
  rotulo: 'Rastreadores',
  singular: 'Rastreador',
  icone: 'caminhao',
  campoTitulo: 'imei',
  descricao: 'Aparelhos de localização das viaturas. O IMEI é único e cada viatura tem no máximo um.',
  campos: [
    { nome: 'imei', rotulo: 'IMEI', tipo: 'texto', obrigatorio: true, max: 20, lista: true, busca: true },
    { nome: 'modelo', rotulo: 'Modelo', tipo: 'texto', obrigatorio: true, max: 60, lista: true },
    { nome: 'marca', rotulo: 'Marca', tipo: 'texto', max: 60 },
    { nome: 'viatura_id', rotulo: 'Viatura', tipo: 'ref', ref: 'kubuka_viaturas', lista: true, filtro: true },
    { nome: 'estado', rotulo: 'Estado', tipo: 'enum', opcoes: [op('ONLINE', 'Online', 'verde'), op('OFFLINE', 'Offline', 'cinza'), op('SEM_SINAL', 'Sem sinal', 'vermelho'), op('BATERIA_BAIXA', 'Bateria baixa', 'amarelo')], padrao: 'ONLINE', lista: true, filtro: true },
    { nome: 'ultima_comunicacao', rotulo: 'Última comunicação', tipo: 'dataHora' },
    { nome: 'bateria', rotulo: 'Bateria (%)', tipo: 'numero', min: 0, max: 100 },
    { nome: 'operadora', rotulo: 'Operadora do chip', tipo: 'enum', opcoes: [op('UNITEL', 'Unitel', 'cinza'), op('MOVICEL', 'Movicel', 'cinza'), op('AFRICELL', 'Africell', 'cinza')], filtro: true },
  ],
  unicos: [['imei']],
  unicosGlobais: true,
  distribuicoes: [{ titulo: 'Rastreadores por estado', campo: 'estado' }],
  regras: {
    antesDeGravar({ atual, final, erros, servicos, usuario }) {
      const viatura = final.viatura_id ? String(final.viatura_id) : '';
      if (!viatura) return;
      if (atual && String(atual.viatura_id ?? '') === viatura) return;
      const empresa = final.empresa_id ?? usuario.empresa_id ?? null;
      if (servicos.store.todos('kubuka_rastreadores').some((r) => r.empresa_id === empresa && !r.arquivado && r.viatura_id === viatura && r.id !== atual?.id)) {
        erros.viatura_id = 'Esta viatura já tem um rastreador.';
      }
    },
  },
});
