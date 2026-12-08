import { definirRecurso } from '../../../nucleo/definir.ts';
import { op } from '../../../nucleo/opcoes.ts';
import { vazio } from '../../../nucleo/texto.ts';
import { pode } from '../../../nucleo/permissoes.ts';

const KZ = { min: 0, max: 100000000000 } as const;
const ENUM_FUNCAO = [op('GERENTE', 'Gerente'), op('SUPERVISOR', 'Supervisor'), op('PROMOTOR', 'Promotor(a)'), op('REPOSITOR', 'Repositor(a)'), op('CHEFE_SESSAO', 'Chefe de Secção'), op('OUTRO', 'Outro')];

/** Estado da ficha (página FichaCadastro): sem foto 3x4 = pendente; com foto, completa só com BI e data de nascimento. */
// tipo-unknown: valores vindos de campos de formulário, de qualquer tipo
export function estadoFicha(f: { foto_3x4_url?: unknown; bi_numero?: unknown; data_nascimento?: unknown }): 'PENDENTE_FOTO' | 'COMPLETO' | 'INCOMPLETO' {
  if (vazio(f.foto_3x4_url)) return 'PENDENTE_FOTO';
  return !vazio(f.bi_numero) && !vazio(f.data_nascimento) ? 'COMPLETO' : 'INCOMPLETO';
}

/** Próxima matrícula TF-AAAA-NNNNN do ano: maior sequência existente + 1 (a página contava; assim nunca repete). */
export function proximaMatricula(ano: number, existentes: readonly string[]): string {
  const prefixo = `TF-${ano}-`;
  const maior = existentes.filter((m) => m.startsWith(prefixo)).reduce((a, m) => Math.max(a, Number(m.slice(prefixo.length)) || 0), 0);
  return `${prefixo}${String(maior + 1).padStart(5, '0')}`;
}

/** Conteúdo do QR do crachá (CrachaDigitalCard): matrícula, nome, função, BI e validade; sem salário nem IBAN. */
// tipo-unknown: valores vindos de campos de formulário, de qualquer tipo
export function dadosCracha(f: Record<string, unknown>): Record<string, string> {
  const funcao = f.funcao === 'OUTRO' && !vazio(f.funcao_personalizada) ? String(f.funcao_personalizada) : String(f.funcao ?? '');
  return { matricula: String(f.matricula ?? ''), nome: String(f.nome_completo ?? ''), funcao, bi: String(f.bi_numero ?? ''), validade: String(f.bi_data_validade ?? '') };
}

// Campos de contrato e pagamento: só a gestão os altera (o colaborador vê a sua ficha mas não muda o seu salário).
const SO_GESTAO = ['cliente_id', 'data_admissao', 'tipo_contrato', 'duracao_contrato_meses', 'data_fim_contrato', 'salario_base_kz', 'subsidio_alimentacao_kz', 'subsidio_transporte_kz', 'contrato_arquivo_url', 'ponto_digital_ativo', 'user_id'] as const;

const PADROES: Record<string, string | number | boolean> = { tipo_contrato: 'INDETERMINADO', subsidio_alimentacao_kz: 0, subsidio_transporte_kz: 0, ponto_digital_ativo: true };

/**
 * Ficha de cadastro (RH) e crachá (réplica de FichaCadastro / CrachaDigital do Base44).
 * A gestão vê todas as da empresa; cada colaborador cria e edita só a sua (uma por utilizador).
 */
export const fichasCadastro = definirRecurso({
  nome: 'fichas_cadastro',
  rotulo: 'Fichas de cadastro',
  singular: 'Ficha de cadastro',
  icone: 'cracha',
  campoTitulo: 'nome_completo',
  ordemPadrao: 'nome_completo',
  descricao: 'Registo pessoal e contratual do colaborador, com foto 3x4 e crachá digital.',
  campos: [
    { nome: 'matricula', rotulo: 'Nº de matrícula (automático)', tipo: 'texto', somenteLeitura: true, max: 20, lista: true },
    { nome: 'user_id', rotulo: 'Utilizador vinculado', tipo: 'texto', max: 64 },
    { nome: 'cliente_id', rotulo: 'Cliente', tipo: 'ref', ref: 'empresas', filtro: true },
    { nome: 'cliente_nome', rotulo: 'Nome do cliente', tipo: 'texto', somenteLeitura: true, max: 120 },
    { nome: 'nome_completo', rotulo: 'Nome completo', tipo: 'texto', obrigatorio: true, max: 160, lista: true },
    { nome: 'foto_3x4_url', rotulo: 'Foto 3x4', tipo: 'imagem' },
    { nome: 'funcao', rotulo: 'Função', tipo: 'enum', opcoes: ENUM_FUNCAO, obrigatorio: true, padrao: 'PROMOTOR', lista: true, filtro: true },
    { nome: 'funcao_personalizada', rotulo: 'Nome da função (se Outro)', tipo: 'texto', max: 80 },
    { nome: 'status', rotulo: 'Estado da ficha', tipo: 'enum', opcoes: [op('PENDENTE_FOTO', 'Pendente de foto', 'amarelo'), op('INCOMPLETO', 'Incompleto', 'azul'), op('COMPLETO', 'Completo', 'verde')], somenteLeitura: true, padrao: 'PENDENTE_FOTO', lista: true, filtro: true },
    { nome: 'data_nascimento', rotulo: 'Data de nascimento', tipo: 'data' },
    { nome: 'naturalidade', rotulo: 'Naturalidade', tipo: 'texto', max: 80 },
    { nome: 'nacionalidade', rotulo: 'Nacionalidade', tipo: 'texto', max: 60, padrao: 'Angolana' },
    { nome: 'sexo', rotulo: 'Sexo', tipo: 'enum', opcoes: [op('M', 'M'), op('F', 'F'), op('OUTRO', 'Outro')] },
    { nome: 'estado_civil', rotulo: 'Estado civil', tipo: 'enum', opcoes: [op('SOLTEIRO', 'Solteiro'), op('CASADO', 'Casado'), op('DIVORCIADO', 'Divorciado'), op('VIUVO', 'Viúvo'), op('UNIAO_FACTO', 'União de facto')] },
    { nome: 'numero_dependentes', rotulo: 'Nº de dependentes', tipo: 'inteiro', min: 0, max: 50, padrao: 0 },
    { nome: 'bi_numero', rotulo: 'Nº do BI', tipo: 'texto', max: 30 },
    { nome: 'bi_data_emissao', rotulo: 'BI — emissão', tipo: 'data' },
    { nome: 'bi_data_validade', rotulo: 'BI — validade', tipo: 'data' },
    { nome: 'bi_arquivo_url', rotulo: 'BI (cópia)', tipo: 'texto', max: 600 },
    { nome: 'nif', rotulo: 'NIF', tipo: 'texto', max: 30 },
    { nome: 'niss', rotulo: 'NISS (Segurança Social)', tipo: 'texto', max: 30 },
    { nome: 'grau_academico', rotulo: 'Grau académico', tipo: 'enum', opcoes: ['SEM_ESCOLARIDADE', 'ENSINO_PRIMARIO', 'ENSINO_SECUNDARIO', 'ENSINO_MEDIO', 'ENSINO_SUPERIOR', 'LICENCIATURA', 'MESTRADO', 'DOUTORAMENTO'].map((v) => op(v, v.replace(/_/g, ' ').toLowerCase())) },
    { nome: 'habilitacao_arquivo_url', rotulo: 'Certificado/habilitação', tipo: 'texto', max: 600 },
    { nome: 'morada', rotulo: 'Morada', tipo: 'texto', max: 200 },
    { nome: 'provincia', rotulo: 'Província', tipo: 'texto', max: 60, padrao: 'Luanda' },
    { nome: 'municipio', rotulo: 'Município', tipo: 'texto', max: 80 },
    { nome: 'bairro', rotulo: 'Bairro', tipo: 'texto', max: 80 },
    { nome: 'telefone', rotulo: 'Telefone', tipo: 'telefone' },
    { nome: 'telefone_alternativo', rotulo: 'Telefone alternativo', tipo: 'telefone' },
    { nome: 'email', rotulo: 'E-mail', tipo: 'email' },
    { nome: 'contacto_emergencia_nome', rotulo: 'Emergência — nome', tipo: 'texto', max: 120 },
    { nome: 'contacto_emergencia_telefone', rotulo: 'Emergência — telefone', tipo: 'telefone' },
    { nome: 'contacto_emergencia_parentesco', rotulo: 'Emergência — parentesco', tipo: 'texto', max: 60 },
    { nome: 'nome_pai', rotulo: 'Nome do pai', tipo: 'texto', max: 120 },
    { nome: 'nome_mae', rotulo: 'Nome da mãe', tipo: 'texto', max: 120 },
    { nome: 'profissao', rotulo: 'Profissão', tipo: 'texto', max: 80 },
    { nome: 'data_admissao', rotulo: 'Data de admissão', tipo: 'data' },
    { nome: 'tipo_contrato', rotulo: 'Tipo de contrato', tipo: 'enum', opcoes: ['INDETERMINADO', 'TERMO_CERTO', 'ESTAGIO', 'SAZONAL', 'PRESTACAO_SERVICOS', 'OUTRO'].map((v) => op(v, v.replace(/_/g, ' ').toLowerCase())), padrao: 'INDETERMINADO' },
    { nome: 'duracao_contrato_meses', rotulo: 'Duração (meses)', tipo: 'inteiro', min: 0, max: 600 },
    { nome: 'data_fim_contrato', rotulo: 'Fim do contrato', tipo: 'data' },
    { nome: 'salario_base_kz', rotulo: 'Salário base (Kz)', tipo: 'inteiro', ...KZ },
    { nome: 'subsidio_alimentacao_kz', rotulo: 'Subsídio de alimentação (Kz)', tipo: 'inteiro', ...KZ, padrao: 0 },
    { nome: 'subsidio_transporte_kz', rotulo: 'Subsídio de transporte (Kz)', tipo: 'inteiro', ...KZ, padrao: 0 },
    { nome: 'iban', rotulo: 'IBAN', tipo: 'texto', max: 40 },
    { nome: 'banco', rotulo: 'Banco', tipo: 'texto', max: 80 },
    { nome: 'contrato_arquivo_url', rotulo: 'Contrato de trabalho', tipo: 'texto', max: 600 },
    { nome: 'registo_criminal_url', rotulo: 'Registo criminal', tipo: 'texto', max: 600 },
    { nome: 'atestado_medico_admissao_url', rotulo: 'Atestado médico de admissão', tipo: 'texto', max: 600 },
    { nome: 'ponto_digital_ativo', rotulo: 'Ponto digital ativo', tipo: 'booleano', padrao: true },
    { nome: 'tamanho_uniforme', rotulo: 'Tamanho de uniforme', tipo: 'enum', opcoes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'].map((v) => op(v, v)) },
    { nome: 'disponibilidade', rotulo: 'Disponibilidade', tipo: 'enum', opcoes: [op('TEMPO_INTEGRAL', 'Tempo integral'), op('MEIO_PERIODO', 'Meio período'), op('FIM_SEMANA', 'Fim de semana'), op('ROTATIVO', 'Rotativo')] },
    { nome: 'observacao', rotulo: 'Observação', tipo: 'textoLongo' },
  ],
  unicos: [['matricula']],
  unicosGlobais: true,
  distribuicoes: [{ titulo: 'Fichas por estado', campo: 'status' }],
  // Quem gere vê todas as fichas da empresa; os outros só a sua.
  escopo: (registro, { usuario, pode }) => pode('arquivar', 'fichas_cadastro') || registro.user_id === usuario.id,
  regras: {
    antesDeGravar({ usuario, atual, valores, final, erros, servicos }) {
      const set = (k: string, v: string | number | boolean | null) => { valores[k] = v; final[k] = v; };
      const gestao = pode(usuario, 'arquivar', 'fichas_cadastro');
      const todas = servicos.store.todos('fichas_cadastro');
      if (atual) {
        // Matrícula e utilizador não mudam; só a gestão mexe em contrato, pagamento, cliente e ponto.
        set('matricula', String(atual.matricula));
        if (!gestao) for (const k of SO_GESTAO) if (k in valores && (valores[k] ?? null) !== (atual[k] ?? null)) { erros[k] = 'Só a gestão altera este campo.'; set(k, (atual[k] as string | number | boolean | null) ?? null); }
        if (!gestao && atual.user_id !== usuario.id) erros.nome_completo = 'Só pode alterar a sua própria ficha.';
        if ('user_id' in valores && (valores.user_id ?? null) !== (atual.user_id ?? null)) { erros.user_id = 'O utilizador da ficha não muda.'; set('user_id', (atual.user_id as string | null) ?? null); } // nosemgrep: node_username — user_id é o nome de um campo, não uma credencial
      } else {
        // Quem não é gestão cria só a sua ficha, sem campos de contrato; a matrícula é do servidor.
        if (!gestao) {
          for (const k of SO_GESTAO) if (k !== 'user_id' && !vazio(valores[k]) && valores[k] !== PADROES[k]) erros[k] = 'Só a gestão preenche este campo.';
          set('user_id', String(usuario.id)); set('ponto_digital_ativo', true);
        } else if (vazio(final.user_id)) set('user_id', null);
        set('matricula', proximaMatricula(new Date().getFullYear(), todas.map((f) => String(f.matricula))));
      }
      if (!vazio(final.user_id) && todas.some((f) => !f.arquivado && f.user_id === final.user_id && f.id !== atual?.id)) erros.user_id = 'Este utilizador já tem ficha de cadastro.'; // nosemgrep: node_username — user_id é o nome de um campo, não uma credencial
      if (vazio(final.nome_completo)) erros.nome_completo = erros.nome_completo ?? 'Indique o nome completo.';
      if (vazio(final.funcao)) erros.funcao = 'Indique a função.';
      if (!vazio(final.bi_data_emissao) && !vazio(final.bi_data_validade) && String(final.bi_data_validade) < String(final.bi_data_emissao)) erros.bi_data_validade = 'A validade do BI não pode ser antes da emissão.';
      if (!vazio(final.data_admissao) && !vazio(final.data_fim_contrato) && String(final.data_fim_contrato) < String(final.data_admissao)) erros.data_fim_contrato = 'O fim do contrato não pode ser antes da admissão.';
      // O cliente vem do cadastro de empresas; o estado da ficha é calculado.
      const cliente = vazio(final.cliente_id) ? null : servicos.store.obter('empresas', String(final.cliente_id));
      if (!vazio(final.cliente_id) && !cliente) erros.cliente_id = 'Cliente inexistente.';
      set('cliente_nome', String(cliente?.nome ?? ''));
      set('status', estadoFicha(final));
    },
  },
});
