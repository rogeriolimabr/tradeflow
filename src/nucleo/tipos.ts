// Tipos centrais do TradeFlow (TypeScript estrito, decisão D14). Sem any.
// Os módulos estendem `Servicos` por fusão de declarações, sem mexer no núcleo:
//   declare module '../../nucleo/tipos.ts' { interface Servicos { crm: ServicosCrm } }

/** Valores que um registo pode guardar (tudo o que vai e vem em JSON). */
export type Primitivo = string | number | boolean | null;
export type ValorJson = Primitivo | readonly ValorJson[] | { readonly [chave: string]: ValorJson | undefined };
/** Valor de um campo (undefined = ausente). */
export type Valor = ValorJson | undefined;

/** Um registo de qualquer cadastro. Os campos de sistema são geridos só pelo servidor. */
export interface Registro {
  id: string;
  empresa_id?: string | null;
  versao?: number;
  arquivado?: boolean;
  criado_em?: string;
  criado_por?: string | null;
  atualizado_em?: string;
  atualizado_por?: string | null;
  [campo: string]: Valor;
}

/** Dados recebidos ou parciais de um registo (antes de validar / durante a validação). */
export type Dados = Record<string, Valor>;
/** Erros de validação por campo. */
export type Erros = Record<string, string>;

/** Utilizador autenticado (o mínimo que o núcleo usa; os registos de acesso têm mais campos). */
export interface Usuario {
  id: string;
  papel: string;
  nome?: string;
  email?: string;
  ativo?: boolean;
  empresa_id?: string | null;
  colaborador_id?: string | null;
  deve_trocar_senha?: boolean;
  [campo: string]: Valor;
}

export type AcaoCrud = 'ler' | 'criar' | 'editar' | 'arquivar' | 'excluir';
export type Cor = 'verde' | 'azul' | 'amarelo' | 'vermelho' | 'roxo' | 'cinza';

export interface Opcao {
  readonly valor: string;
  readonly rotulo: string;
  readonly cor: Cor;
}

/** Declaração de um campo de cadastro. */
export interface DefCampo {
  readonly nome: string;
  readonly rotulo: string;
  readonly tipo: string;
  readonly obrigatorio?: boolean;
  readonly max?: number;
  readonly min?: number;
  readonly padrao?: Valor;
  readonly lista?: boolean;
  readonly busca?: boolean;
  readonly filtro?: boolean;
  readonly secao?: string;
  readonly ajuda?: string;
  /** Só para `imagem`: valor fixo aceite no lugar do endereço (ex.: marcador de foto pendente do supervisor). */
  readonly marcador?: string;
  readonly opcoes?: readonly Opcao[];
  /** Cadastro de destino (tipo "ref"). */
  readonly ref?: string;
  /** Só aceita destinos cujos campos tenham estes valores (ex.: { funcao: ['MOTORISTA'] }). */
  readonly refFiltro?: Readonly<Record<string, readonly Valor[]>>;
  readonly somenteLeitura?: boolean;
  readonly oculto?: boolean;
  readonly apenasAdmin?: boolean;
  readonly opcoesPermitidas?: (usuario: Usuario) => readonly string[];
}

/** Serviços disponíveis aos ganchos e aos módulos. Os módulos acrescentam os seus (fusão de declarações). */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- ponto de extensão dos módulos
export interface Servicos {}

export interface ContextoBase {
  usuario: Usuario;
  servicos: Servicos;
  recurso: string;
  pode: (acao: string, chave: string) => boolean;
  falhar: (status: number, mensagem: string) => never;
}
export interface ContextoGravar extends ContextoBase {
  atual: Registro | null;
  valores: Dados;
  final: Dados;
  erros: Erros;
  entrada: Dados;
  definir: Dados;
}
export interface ContextoCriar extends ContextoBase {
  registro: Registro;
  simular: boolean;
}
export interface ContextoArquivar extends ContextoBase {
  atual: Registro;
}
export type AcaoGravada = 'criar' | 'editar' | 'arquivar' | 'restaurar' | 'excluir';
export interface ContextoDepois extends ContextoBase {
  acao: AcaoGravada;
  registro: Registro;
  atual: Registro | null;
}
export interface ContextoAcao extends ContextoBase {
  registro: Registro;
}

/** Ganchos de regra de negócio de um recurso (todos opcionais). */
export interface Regras {
  semEmpresa?: (final: Dados) => boolean;
  antesDeGravar?: (ctx: ContextoGravar) => void;
  aoCriar?: (ctx: ContextoCriar) => Dados | void;
  antesDeArquivar?: (ctx: ContextoArquivar) => void;
  depois?: (ctx: ContextoDepois) => void;
}

/** Resultado devolvido por uma ação própria de registo. */
export type ResultadoAcao = { readonly [chave: string]: Valor } | readonly Valor[];

export interface DefAcao {
  readonly chave: string;
  readonly rotulo: string;
  readonly icone?: string;
  readonly permissao?: string;
  readonly tom?: string;
  readonly visivel?: (registro: Registro, usuario: Usuario) => boolean;
  readonly executar: (ctx: ContextoAcao) => ResultadoAcao | void;
  readonly confirmar?: { readonly titulo: string; readonly texto: string; readonly rotulo: string };
}

export interface DefPendencia {
  readonly chave: string;
  readonly rotulo: string;
  readonly teste: (r: Registro) => boolean;
}
export interface DefDuplicado {
  readonly motivo: string;
  readonly chave?: (r: Registro) => string | null | undefined;
  readonly detectar?: (registros: readonly Registro[]) => Registro[][];
}
export interface DefDistribuicao {
  readonly titulo: string;
  readonly campo: string;
  readonly filtro?: (r: Registro) => boolean;
}
export interface DefImportacao {
  readonly chaves: readonly string[];
  readonly sinonimos?: Readonly<Record<string, readonly string[]>>;
  readonly criarReferencias?: readonly string[];
}

/** Declaração de um cadastro (o que um módulo escreve em definirRecurso). */
export interface EntradaRecurso {
  readonly nome: string;
  readonly rotulo: string;
  readonly singular: string;
  readonly campoTitulo: string;
  readonly campos: readonly DefCampo[];
  readonly icone?: string;
  readonly descricao?: string;
  readonly porEmpresa?: boolean;
  readonly inquilino?: boolean;
  readonly ordemPadrao?: string;
  readonly unicos?: readonly (readonly string[])[];
  readonly unicosGlobais?: boolean;
  readonly camposSecretos?: readonly string[];
  readonly validar?: (final: Dados) => Erros;
  readonly pendencias?: readonly DefPendencia[];
  readonly duplicados?: readonly DefDuplicado[];
  readonly distribuicoes?: readonly DefDistribuicao[];
  readonly importacao?: DefImportacao | null;
  readonly acoes?: readonly DefAcao[];
  readonly regras?: Regras;
  readonly opcaoAtiva?: (r: Registro) => boolean;
  /** Restringe a visibilidade dentro da empresa (ex.: o promotor só vê o que é seu). */
  readonly escopo?: (registro: Registro, ctx: { usuario: Usuario; pode: (acao: string, chave: string) => boolean; obter: (recurso: string, id: string) => Registro | null; achar: (recurso: string, campo: string, valor: string) => Registro | null }) => boolean;
}

/** Cadastro já com os valores por omissão aplicados (o que o núcleo usa). */
export interface DefRecurso extends EntradaRecurso {
  readonly porEmpresa: boolean;
  readonly inquilino: boolean;
  readonly ordemPadrao: string;
  readonly unicos: readonly (readonly string[])[];
  readonly pendencias: readonly DefPendencia[];
  readonly duplicados: readonly DefDuplicado[];
  readonly distribuicoes: readonly DefDistribuicao[];
  readonly acoes: readonly DefAcao[];
  readonly regras: Regras;
  readonly importacao: DefImportacao | null;
  readonly camposSecretos: readonly string[];
}

/** Cadastro registado (sabe a que módulo pertence). */
export interface DefRecursoRegistado extends DefRecurso {
  readonly modulo: string;
}

/** Permissões por papel: papel → (recurso ou capacidade) → ações. */
export type MapaPermissoes = Readonly<Record<string, Readonly<Record<string, readonly string[]>>>>;

export interface EntradaModulo {
  readonly nome: string;
  readonly rotulo: string;
  readonly recursos: readonly DefRecurso[];
  readonly permissoes?: MapaPermissoes;
  readonly papeis?: readonly Opcao[];
  readonly colecoesInternas?: readonly string[];
  /** Nome de ícone (ver components/recurso/icones) mostrado no cartão do módulo. */
  readonly icone?: string;
  /** Frase curta do cartão do módulo. */
  readonly descricao?: string;
  /** Nome de cor de destaque do cartão (só dado; a interface decide o desenho). */
  readonly cor?: string;
}
export interface DefModulo extends EntradaModulo {
  readonly permissoes: MapaPermissoes;
  readonly papeis: readonly Opcao[];
  readonly colecoesInternas: readonly string[];
  readonly icone: string;
  readonly descricao: string;
  readonly cor: string;
}
