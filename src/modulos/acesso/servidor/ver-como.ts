// "Ver como função" (TVERCOMO): o modo fica guardado na sessão do servidor; início e fim ficam na auditoria.
import { z } from 'zod';
import { ErroHttp } from '../../../nucleo/servidor/http.ts';
import type { Auditoria } from '../../../nucleo/servidor/auditoria.ts';
import type { StoreSqlite } from '../../../nucleo/servidor/store-sqlite.ts';
import { matrizSugerida, recursoInquilino } from '../../../nucleo/registro.ts';
import { ehAdmin } from '../../../nucleo/papel.ts';
import type { Usuario } from '../../../nucleo/tipos.ts';
import {
  AUDITORIA_VER_COMO_FIM, AUDITORIA_VER_COMO_INICIO, criarEstado, emVerComo, estaAtivo, podeIniciarVerComo, type EstadoVerComo,
} from '../../../nucleo/ver-como.ts';
import { funcoesDaEmpresa } from '../regras.ts';

const COLECAO = 'ver_como';
/** Entrada do pedido (validada na rota com corpoValidado, D14). */
export const EntradaVerComo = z.object({
  empresa_id: z.string({ error: 'Indique a empresa.' }).min(1, 'Indique a empresa.').max(100),
  funcao: z.string({ error: 'Indique a função.' }).regex(/^[a-z][a-z0-9_]{1,39}$/, 'Função inválida.'),
}).strict();
export type EntradaVerComoDados = z.output<typeof EntradaVerComo>;

// tipo-unknown: valor de uma coluna lida do registo
const num = (v: unknown): number => (typeof v === 'number' ? v : 0);
// tipo-unknown: valor de uma coluna lida do registo
const txt = (v: unknown): string => (typeof v === 'string' ? v : '');

/** O que a faixa «A ver como» mostra: nomes legíveis da empresa e da função vistas (nunca dados da pessoa). */
export interface DescricaoVerComo { empresa_id: string; empresa_nome: string; funcao: string; funcao_nome: string; expira_em: number }

export function descreverVerComo(store: StoreSqlite, estado: EstadoVerComo): DescricaoVerComo {
  const empresa = store.obter(recursoInquilino(), estado.empresa_id);
  const nomeEmpresa = empresa ? (txt(empresa['nome_curto']) || txt(empresa['nome'])) : '';
  const funcao = funcoesDaEmpresa(store, estado.empresa_id).find((f) => f.chave === estado.funcao);
  return {
    empresa_id: estado.empresa_id,
    empresa_nome: nomeEmpresa || estado.empresa_id,
    funcao: estado.funcao,
    funcao_nome: (funcao ? txt(funcao['nome']) : '') || estado.funcao,
    expira_em: estado.expira_em,
  };
}

export interface VerComo {
  /** O modo desta sessão, se ainda valer (expirado = termina e fica registado). */
  estado: (sessaoId: string | null | undefined, real?: Usuario) => EstadoVerComo | null;
  iniciar: (real: Usuario, sessaoId: string, entrada: EntradaVerComoDados) => EstadoVerComo;
  terminar: (real: Usuario, sessaoId: string, motivo?: string) => void;
}

export function criarVerComo({ store, auditoria }: { store: StoreSqlite; auditoria: Auditoria }): VerComo {
  const registar = (real: Pick<Usuario, 'id' | 'nome'>, acao: string, sessaoId: string, e: Pick<EstadoVerComo, 'empresa_id' | 'funcao'>, motivo?: string) =>
    auditoria.registrar({ usuario: real, acao, recurso: 'funcoes_acesso', registro: { id: sessaoId, empresa_id: e.empresa_id, nome: `A ver como: ${e.funcao}${motivo ? ` (${motivo})` : ''}` } });

  function ler(sessaoId: string | null | undefined): { estado: EstadoVerComo; usuarioId: string } | null {
    if (!sessaoId) return null;
    const r = store.obter(COLECAO, sessaoId);
    if (!r) return null;
    return { usuarioId: txt(r['usuario_id']), estado: { empresa_id: txt(r['empresa_id']), funcao: txt(r['funcao']), inicio: num(r['inicio']), expira_em: num(r['expira_em']) } };
  }

  function terminar(real: Pick<Usuario, 'id' | 'nome'>, sessaoId: string, motivo = 'saiu'): void {
    const atual = ler(sessaoId);
    if (!atual) return;
    store.remover(COLECAO, sessaoId);
    registar(real, AUDITORIA_VER_COMO_FIM, sessaoId, atual.estado, motivo);
  }

  return {
    estado(sessaoId, real) {
      const atual = ler(sessaoId);
      if (!atual || !sessaoId) return null;
      if (estaAtivo(atual.estado, Date.now())) return atual.estado;
      terminar(real ?? { id: atual.usuarioId, nome: 'sistema' }, sessaoId, 'expirou');
      return null;
    },

    iniciar(real, sessaoId, entrada) {
      if (emVerComo(real) || !podeIniciarVerComo(real)) throw new ErroHttp(403, 'Sem permissão para ver como outra função.');
      if (ler(sessaoId)) throw new ErroHttp(409, 'Já está a ver como outra função. Saia primeiro.');
      const { empresa_id: empresaId, funcao } = entrada;
      const empresa = store.obter(recursoInquilino(), empresaId);
      if (!empresa) throw new ErroHttp(404, 'Empresa inexistente.');
      if (!ehAdmin(real) && real.empresa_id !== empresaId) throw new ErroHttp(403, 'Só pode ver como uma função da sua empresa.');
      const funcoes = funcoesDaEmpresa(store, empresaId);
      const existe = funcoes.length > 0 ? funcoes.some((f) => f.chave === funcao && f.ativo !== false) : Object.hasOwn(matrizSugerida(), funcao);
      if (!existe) throw new ErroHttp(404, 'Função inexistente nessa empresa.');
      const sessao = store.obter('sessoes', sessaoId);
      const estado = criarEstado(Date.now(), empresaId, funcao, sessao ? num(sessao['expira_em']) : Date.now());
      store.inserir(COLECAO, { id: sessaoId, usuario_id: real.id, ...estado });
      registar(real, AUDITORIA_VER_COMO_INICIO, sessaoId, estado);
      return estado;
    },

    terminar,
  };
}
