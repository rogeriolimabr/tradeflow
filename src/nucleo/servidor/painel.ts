// Painel genérico: totais, qualidade, pendências, duplicados e distribuições declarados pelos recursos.
import type { DefCampo, Registro, Usuario, Cor } from '../tipos.ts';
import { RECURSOS, ORDEM_MENU, opcao } from '../registro.ts';
import { pode, ehAdmin } from '../permissoes.ts';
import type { Registros } from './registros.ts';
import type { Auditoria } from './auditoria.ts';

export type Contagem = { valor: string; total: number; rotulo: string; cor: Cor };
export type GrupoDuplicado = { recurso: string; motivo: string; itens: { id: string; titulo: string; empresa: string | null | undefined }[] };

function agruparPorEmpresa(itens: readonly Registro[]): Registro[][] {
  const m = new Map<string, Registro[]>();
  for (const r of itens) {
    const k = r.empresa_id ?? '';
    const lista = m.get(k) ?? [];
    lista.push(r);
    m.set(k, lista);
  }
  return [...m.values()];
}

function contarPor(itens: readonly Registro[], c: DefCampo): Contagem[] {
  const out = new Map<string, number>();
  for (const r of itens) {
    const v = r[c.nome];
    const k = v === null || v === undefined || typeof v === 'object' ? '__vazio' : String(v);
    out.set(k, (out.get(k) ?? 0) + 1);
  }
  return [...out.entries()]
    .map(([valor, total]) => ({ valor, total, rotulo: valor === '__vazio' ? 'Não definido' : opcao(c, valor)?.rotulo ?? valor, cor: opcao(c, valor)?.cor ?? 'cinza' }))
    .sort((a, b) => b.total - a.total);
}

export function criarPainel({ registros, auditoria }: { registros: Registros; auditoria: Auditoria }) {
  function duplicadosDe(nome: string, itens: readonly Registro[]): GrupoDuplicado[] {
    const d = registros.def(nome);
    const grupos: { motivo: string; itens: Registro[] }[] = [];
    for (const detetor of d.duplicados) {
      for (const daEmpresa of agruparPorEmpresa(itens)) {
        if (detetor.detectar) {
          for (const g of detetor.detectar(daEmpresa)) grupos.push({ motivo: detetor.motivo, itens: g });
          continue;
        }
        const chave = detetor.chave;
        if (!chave) continue;
        const porChave = new Map<string, Registro[]>();
        for (const r of daEmpresa) {
          const k = chave(r);
          if (!k || !k.replace(/\|/g, '')) continue;
          const lista = porChave.get(k) ?? [];
          lista.push(r);
          porChave.set(k, lista);
        }
        for (const g of porChave.values()) if (g.length > 1) grupos.push({ motivo: detetor.motivo, itens: g });
      }
    }
    return grupos.map((g) => ({
      recurso: nome,
      motivo: g.motivo,
      itens: registros.enriquecer(nome, g.itens).map((r) => ({ id: r.id, titulo: registros.titulo(nome, r), empresa: r._empresa })),
    }));
  }

  function resumo(usuario: Usuario, consulta: { empresa_id?: string } = {}) {
    const empresaId = ehAdmin(usuario) ? consulta.empresa_id || undefined : (usuario.empresa_id ?? undefined);
    const recursos: { recurso: string; rotulo: string; total: number; qualidade: number; pendencias: { chave: string; rotulo: string; total: number }[] }[] = [];
    const duplicados: GrupoDuplicado[] = [];
    const distribuicoes: { recurso: string; titulo: string; itens: Contagem[] }[] = [];
    let total = 0;
    let comPendencia = 0;

    for (const nome of ORDEM_MENU) {
      if (!pode(usuario, 'ler', nome)) continue;
      const d = RECURSOS[nome];
      if (!d) continue;
      const itens = registros.visiveis(usuario, nome, { empresaId });
      const pendentes = itens.filter((r) => d.pendencias.some((p) => p.teste(r))).length;
      total += itens.length;
      comPendencia += pendentes;
      recursos.push({
        recurso: nome,
        rotulo: d.rotulo,
        total: itens.length,
        qualidade: itens.length ? Math.round(((itens.length - pendentes) / itens.length) * 100) : 100,
        pendencias: d.pendencias.map((p) => ({ chave: p.chave, rotulo: p.rotulo, total: itens.filter((r) => p.teste(r)).length })).filter((p) => p.total),
      });
      duplicados.push(...duplicadosDe(nome, itens));
      for (const dist of d.distribuicoes) {
        const c = d.campos.find((x) => x.nome === dist.campo);
        if (!c) continue;
        const filtro = dist.filtro;
        const base = filtro ? itens.filter((r) => filtro(r)) : itens;
        if (base.length) distribuicoes.push({ recurso: nome, titulo: dist.titulo, itens: contarPor(base, c) });
      }
    }

    return {
      empresa_id: empresaId ?? null,
      qualidade_geral: total ? Math.round(((total - comPendencia) / total) * 100) : 100,
      recursos,
      distribuicoes,
      duplicados,
      recentes: pode(usuario, 'ler', 'auditoria') ? auditoria.listar(usuario, { empresa_id: empresaId, por_pagina: '8' }, { semTotal: true }).itens : [],
    };
  }

  return { resumo };
}

export type Painel = ReturnType<typeof criarPainel>;
