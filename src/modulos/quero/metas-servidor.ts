// Apuramento de metas comerciais lido do servidor (T60c, réplica de metasOlive): liga as regras puras (metas-comerciais.ts)
// ao livro de eventos de venda e às metas da empresa.
import { ehAdmin } from '../../nucleo/permissoes.ts';
import type { Registro, Usuario } from '../../nucleo/tipos.ts';
import { alvoDoApuramento, apurarMetas, validarMes, ErroMeta, type ApuramentoVendedor, type EventoMeta, type MetaRegisto } from './metas-comerciais.ts';

type Leitor = {
  store: { obter(recurso: string, id: string): Registro | null; todos(recurso: string): Registro[] };
  registros: { exigir(usuario: Usuario, acao: string, recurso: string): void };
};
type Campos = { [campo: string]: string | number | boolean | null | undefined };
const campos = (r: Registro): Campos => r as unknown as Campos; // tipo-unknown: o registo genérico não declara os campos de cada recurso
const TIPOS = ['RECONHECIMENTO', 'DEVOLUCAO_RECEBIDA', 'CANCELAMENTO_VENDA'] as const;

export type VendedorApurado = ApuramentoVendedor & { nome: string | null };
export type ResultadoApuramento = { mes: string; ambiente_teste: boolean; vendedores: VendedorApurado[]; total: number };

/**
 * Metas do mês (AAAA-MM, Luanda) da empresa do utilizador. Só perfis de venda/gestão; o vendedor só vê as suas.
 * O vendedor de cada evento vem da venda; o ambiente (teste/real) vem do vendedor e é o do utilizador que consulta.
 */
export function apuramentoDeMetas(s: Leitor, usuario: Usuario, consulta: { mes?: string; vendedor_id?: string } = {}, agora = new Date().toISOString()): ResultadoApuramento {
  // O papel VENDEDOR vem do cadastro da equipa (o papel de acesso do vendedor é `promotor`): cadastro ativo e associado a este utilizador.
  const vendedorPeloCadastro = !ehAdmin(usuario) && s.store.todos('cadastros_equipa').some((c) => !c.arquivado && (c.empresa_id ?? null) === (usuario.empresa_id ?? null) && campos(c).user_id === usuario.id && campos(c).funcao === 'VENDEDOR' && campos(c).estado_acesso === 'ATIVO');
  if (!vendedorPeloCadastro) s.registros.exigir(usuario, 'ler', 'quero_metas_comerciais'); // o vendedor só vê as suas (alvo fixado abaixo)
  const funcao = ehAdmin(usuario) ? 'ADMIN' : vendedorPeloCadastro ? 'VENDEDOR' : String(usuario.papel ?? '').toUpperCase();
  const alvo = alvoDoApuramento(funcao, usuario.id, consulta.vendedor_id?.trim() || undefined);
  const mes = validarMes(consulta.mes?.trim() || undefined, agora);
  const empresa = usuario.empresa_id ?? null;
  const todas = ehAdmin(usuario) && !empresa; // administração global vê todas as empresas
  const daEmpresa = (recurso: string) => s.store.todos(recurso).filter((r) => !r.arquivado && (todas || (r.empresa_id ?? null) === empresa)).map(campos);
  const teste = (id: string) => { const u = s.store.obter('usuarios', id); return u?.is_teste === true || u?.is_teste === 1; };
  const ambienteTeste = teste(usuario.id);
  const vendas = new Map(daEmpresa('quero_vendas').map((v) => [String(v.id), v]));
  const eventos: EventoMeta[] = [];
  for (const e of daEmpresa('quero_eventos_venda')) {
    const tipo = TIPOS.find((t) => t === e.tipo);
    const venda = vendas.get(String(e.venda_id));
    const vendedor = venda ? String(venda.vendedor_id ?? '') : '';
    if (!tipo || !vendedor) continue;
    eventos.push({ tipo, valor: Number(e.valor ?? 0), data_hora: String(e.data_hora), vendedor_id: vendedor, is_teste: teste(vendedor) });
  }
  const metas: MetaRegisto[] = daEmpresa('quero_metas_comerciais').map((m) => ({
    id: String(m.id), user_id: String(m.user_id), periodo: String(m.periodo), tipo: String(m.tipo), valor_meta: Number(m.valor_meta ?? 0),
    unidade: String(m.unidade ?? ''), status: String(m.status), is_teste: m.is_teste === true || m.is_teste === 1,
  }));
  const apurado = apurarMetas(eventos, metas, mes, ambienteTeste, alvo);
  // Nome de cada vendedor: cadastro da equipa ativo da empresa (T53), senão o nome do utilizador; sem nome fica null (o ecrã mostra o id).
  const nomes = new Map(daEmpresa('cadastros_equipa').filter((c) => c.estado_acesso === 'ATIVO' && c.user_id).map((c) => [String(c.user_id), String(c.nome ?? '').trim()]));
  const nomeDe = (id: string): string | null => nomes.get(id) || String(s.store.obter('usuarios', id)?.nome ?? '').trim() || null;
  const vendedores = apurado.vendedores.map((v) => ({ ...v, nome: nomeDe(v.user_id) }));
  return { mes, ambiente_teste: ambienteTeste, ...apurado, vendedores };
}

export { ErroMeta };
