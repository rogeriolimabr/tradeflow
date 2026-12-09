// Dossiê executivo lido do servidor (T40l): liga calcularDossie aos registos da empresa no período.
import { ehAdmin } from '../../nucleo/permissoes.ts';
import type { Registro, Usuario } from '../../nucleo/tipos.ts';
import { calcularDossie, type Dossie } from './dossie-executivo.ts';

type Leitor = {
  store: { todos(recurso: string): Registro[] };
  registros: { exigir(usuario: Usuario, acao: string, recurso: string): void };
};
export class ErroDossie extends Error {
  status: number;
  constructor(status: number, mensagem: string) { super(mensagem); this.status = status; }
}
type Campos = { [campo: string]: string | number | boolean | null | undefined };
const campos = (r: Registro): Campos => r as unknown as Campos; // tipo-unknown: o registo genérico não declara os campos de cada recurso
const DATA = /^\d{4}-\d{2}-\d{2}$/;

/** Dossiê de uma empresa num período (datas AAAA-MM-DD, inclusivas). Só quem edita campanhas (gestão); fora do admin, só a própria empresa. */
export function dossieDaEmpresa(s: Leitor, usuario: Usuario, consulta: { empresa_id?: string; data_inicio?: string; data_fim?: string }): Dossie {
  s.registros.exigir(usuario, 'editar', 'campanhas_gamificacao');
  const ini = consulta.data_inicio ?? '';
  const fim = consulta.data_fim ?? '';
  if (!DATA.test(ini) || !DATA.test(fim) || ini > fim) throw new ErroDossie(422, 'Indique data_inicio e data_fim válidas (AAAA-MM-DD).');
  const empresa = ehAdmin(usuario) ? consulta.empresa_id : usuario.empresa_id;
  if (!empresa) throw new ErroDossie(422, 'Indique a empresa (empresa_id).');
  const da = (recurso: string) => s.store.todos(recurso).filter((r) => r.empresa_id === empresa && !r.arquivado).map(campos);
  const noPeriodo = (data: string | number | boolean | null | undefined) => typeof data === 'string' && data.slice(0, 10) >= ini && data.slice(0, 10) <= fim;
  const visitas = new Map(da('visitas').map((v) => [String(v.id), v]));
  const checks = da('checks_diarios').filter((c) => noPeriodo(c.data)).map((c) => {
    const v = visitas.get(String(c.visita_id));
    const lat = v?.checkin_lat; const lng = v?.checkin_lng;
    const gps = lat != null && lat !== '' && Number(lat) !== 0;
    return { loja_id: String(c.loja_id ?? ''), geo_lat: gps ? Number(lat) : null, geo_lng: gps && lng != null ? Number(lng) : null };
  });
  const ocorrencias = da('ocorrencias').filter((o) => noPeriodo(o.data_ocorrencia)).map((o) => ({
    tipo: String(o.tipo), status: o.status === 'ENCERRADA' || o.concluida_em ? 'ENCERRADA' : String(o.status ?? ''), prioridade: String(o.prioridade ?? ''),
    data_resolucao: o.concluida_em ? String(o.concluida_em) : undefined, created_date: String(o.criado_em ?? ''), titulo: String(o.titulo ?? ''), loja_nome: String(o.loja_id ?? ''),
  }));
  return calcularDossie({
    lojas: da('lojas').filter((l) => l.status !== 'INATIVA').map((l) => ({ id: String(l.id) })),
    checks,
    ocorrencias,
    vendas: da('vendas').filter((v) => noPeriodo(v.data)).map((v) => ({ valor_total: Number(v.valor_total_kz) || 0 })),
    colaboradores: da('colaboradores').map((c) => ({ funcao: String(c.funcao ?? ''), status: String(c.status ?? '') })),
  });
}
