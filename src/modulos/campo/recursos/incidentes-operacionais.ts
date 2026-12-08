import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import type { Valor } from '../../../nucleo/tipos.ts';
import { vazio } from '../../../nucleo/texto.ts';

const MODULOS = ([
  ['CHECK_GONDOLA', 'Check Gôndola'], ['ROTEIRO_GPS', 'Roteiro / GPS'], ['PORTAL_CLIENTE', 'Portal Cliente'], ['IMPORTACAO_DADOS', 'Importação Dados'],
  ['ACESSO_CLIENTE', 'Acesso Cliente'], ['FOTO_CAMPO', 'Foto Campo'], ['GEOLOCALIZACAO', 'Geolocalização'], ['LEGACY_ID', 'ID Legado'],
  ['BLINDAGEM_QA', 'Blindagem / QA'], ['ONBOARDING_FLOW', 'Onboarding'], ['OUTRO', 'Outro'],
] as const).map(([v, r]) => op(v, r, 'cinza'));
const RISCOS = [op('CRITICO', 'Crítico', 'vermelho'), op('ALTO', 'Alto', 'amarelo'), op('MEDIO', 'Médio', 'azul'), op('BAIXO', 'Baixo', 'cinza')];
const ESTADOS = [op('ABERTO', 'Aberto', 'amarelo'), op('CORRIGIDO', 'Corrigido', 'verde'), op('CORRIGIDO_TRAVADO', 'Corrigido e travado', 'verde'), op('REINCIDENTE', 'Reincidente', 'vermelho')];
const CORRIGIDOS = ['CORRIGIDO', 'CORRIGIDO_TRAVADO'];

/**
 * Incidentes operacionais (réplica de IncidenteOperacional do Base44: RegistroIncidentes.jsx e CentroSeguranca.jsx):
 * histórico de falhas com causa raiz, correção e reincidências. Só a gestão lê e grava (Base44: admin/misto gravam,
 * coordenador lê); nunca se apaga (o Base44 deixava o admin apagar; aqui o histórico fica, arquiva-se).
 */
export const incidentesOperacionais = definirRecurso({
  nome: 'incidentes_operacionais',
  rotulo: 'Incidentes operacionais',
  singular: 'Incidente',
  icone: 'alerta',
  campoTitulo: 'titulo',
  ordemPadrao: '-data_deteccao',
  descricao: 'Histórico de falhas técnicas com sintoma, causa raiz, correção e reincidências.',
  campos: [
    { nome: 'titulo', rotulo: 'Título do incidente', tipo: 'texto', max: 200, obrigatorio: true, lista: true, busca: true },
    { nome: 'modulo', rotulo: 'Módulo afetado', tipo: 'enum', opcoes: MODULOS, obrigatorio: true, lista: true, filtro: true },
    { nome: 'sintoma', rotulo: 'Sintoma relatado', tipo: 'texto', max: 2000 },
    { nome: 'causa_raiz', rotulo: 'Causa raiz identificada', tipo: 'texto', max: 2000 },
    { nome: 'correcao_aplicada', rotulo: 'Correção aplicada', tipo: 'texto', max: 2000 },
    { nome: 'nivel_risco', rotulo: 'Nível de risco', tipo: 'enum', opcoes: RISCOS, obrigatorio: true, padrao: 'ALTO', lista: true, filtro: true },
    { nome: 'status', rotulo: 'Estado', tipo: 'enum', opcoes: ESTADOS, obrigatorio: true, padrao: 'ABERTO', lista: true, filtro: true },
    { nome: 'num_reincidencias', rotulo: 'Nº de reincidências', tipo: 'inteiro', min: 0, max: 100000, padrao: 0, lista: true },
    { nome: 'data_deteccao', rotulo: 'Data e hora de deteção', tipo: 'texto', max: 40, lista: true, ajuda: 'Por omissão, o momento do registo.' },
    { nome: 'data_correcao', rotulo: 'Data e hora da correção', tipo: 'texto', max: 40, somenteLeitura: true },
    { nome: 'teste_regressao_vinculado', rotulo: 'Teste de regressão vinculado', tipo: 'texto', max: 200, ajuda: 'Obrigatório para «Corrigido e travado».' },
    { nome: 'arquivos_corrigidos', rotulo: 'Ficheiros corrigidos', tipo: 'texto', max: 2000, ajuda: 'Um por linha.' },
    { nome: 'observacao', rotulo: 'Observação', tipo: 'texto', max: 2000 },
  ],
  pendencias: [
    { chave: 'abertos', rotulo: 'Incidentes abertos', teste: (r) => r.status === 'ABERTO' },
    { chave: 'reincidentes', rotulo: 'Reincidentes', teste: (r) => r.status === 'REINCIDENTE' || Number(r.num_reincidencias ?? 0) > 0 },
  ],
  distribuicoes: [{ titulo: 'Incidentes por risco', campo: 'nivel_risco' }, { titulo: 'Incidentes por módulo', campo: 'modulo' }],
  regras: {
    antesDeGravar({ atual, valores, final, erros }) {
      const pondo = (k: string, v: Valor) => { valores[k] = v; final[k] = v; };
      // Deteção: o momento do registo, a menos que a gestão indique outro (incidente descoberto depois).
      if (!atual && vazio(final.data_deteccao)) pondo('data_deteccao', new Date().toISOString());
      // «Corrigido e travado» = corrigido e protegido por um teste de regressão (descrição do estado no Base44).
      if (final.status === 'CORRIGIDO_TRAVADO' && vazio(final.teste_regressao_vinculado)) {
        erros.teste_regressao_vinculado = 'Indique o teste de regressão que protege este incidente.';
      }
      // Data da correção: do servidor, carimbada ao passar a corrigido; limpa-se se voltar a aberto/reincidente.
      const corrigido = CORRIGIDOS.includes(String(final.status));
      const estavaCorrigido = CORRIGIDOS.includes(String(atual?.status));
      if (corrigido && !estavaCorrigido) pondo('data_correcao', new Date().toISOString());
      else if (!corrigido) pondo('data_correcao', null);
      else pondo('data_correcao', atual?.data_correcao ?? null);
    },
  },
});
