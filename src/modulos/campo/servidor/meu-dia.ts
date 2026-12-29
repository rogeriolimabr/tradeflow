// «O meu dia» e «dias anteriores» da supervisão (réplica de meu_dia e dias_anteriores de presencaSupervisorCampo do Base44). Só leitura.
// Diferença: a rota vem das lojas com `supervisor_id` = a pessoa (o Base44 tinha RotaSupervisorCampo); a gestão vê todas as lojas ativas.
import type { Registro, Usuario } from '../../../nucleo/tipos.ts';
import { ErroHttp } from '../../../nucleo/servidor/http.ts';
import { pode } from '../../../nucleo/permissoes.ts';
import { dataDeLuanda, veEquipa } from '../regras.js';
import { listaDeTextosJson, passoVisivel } from '../itens-roteiro.ts';
import { limparPendencias, ordenarPainelSupervisao, pendenciasDoMeuDia, resumoDiaAnterior, trintaDiasAnteriores, type DiaAnteriorSupervisor, type LinhaPainelSupervisao } from '../presenca-supervisor.ts';

type Lista = { filtrar(u: Usuario, r: string, f?: Record<string, string>): Registro[] };
type Servicos = { registros: Lista };
type PresencaDia = Parameters<typeof resumoDiaAnterior>[0]['presenca']; // tipo-unknown: registo genérico lido só pelos campos da regra
const DIA = /^\d{4}-\d{2}-\d{2}$/;
const txt = (v: unknown): string => String(v ?? '').trim(); // tipo-unknown: campo de registo genérico

export function criarMeuDiaSupervisor({ registros }: Servicos) {
  const ler = (u: Usuario, recurso: string, f: Record<string, string> = {}): Registro[] => {
    try { return registros.filtrar(u, recurso, f); } catch { return []; } // sem permissão: o bloco fica vazio
  };

  function contexto(usuario: Usuario) {
    if (!veEquipa((a: string, c: string) => pode(usuario, a, c))) throw new ErroHttp(403, 'Esta leitura é para a supervisão.');
    const gestao = pode(usuario, 'arquivar', 'presencas_supervisor_campo');
    const pessoa = String(usuario.colaborador_id ?? '');
    if (!pessoa && !gestao) throw new ErroHttp(422, 'O seu acesso não está ligado a uma ficha de colaborador.');
    const lojas = ler(usuario, 'lojas').filter((l) => l.status === 'ATIVA' && (gestao || l.supervisor_id === pessoa)).map((l) => txt(l.nome)).filter(Boolean);
    const alocadas = ler(usuario, 'alocacoes_acao', { status: 'ATIVA' }).filter((a) => a.pessoa_id === pessoa).map((a) => String(a.acao_id));
    const acoes = alocadas.length ? alocadas : ler(usuario, 'acoes_campo').map((a) => String(a.id));
    return { pessoa, lojas: [...new Set(lojas)], acoes: new Set(acoes) };
  }

  /** Loja visitada no dia = há troca (não anulada) ou contagem (como o Base44; o check diário não conta); faturas em revisão contam sempre. */
  function estadoLoja(loja: string, dia: string, d: { trocas: Registro[]; contagens: Registro[]; faturas: Registro[] }) {
    const trocas = d.trocas.filter((t) => txt(t.loja_nome) === loja && t.data === dia && t.estado_troca !== 'ANULADA').length;
    const contagens = d.contagens.filter((c) => txt(c.loja_nome) === loja && c.data === dia).length;
    return { visitada: trocas > 0 || contagens > 0, trocas, contagens, faturas_revisao: d.faturas.filter((f) => txt(f.loja_nome) === loja).length };
  }

  function atividades(u: Usuario, acoes: Set<string>, pessoa: string, dia: string, funcao: string) {
    const itens = ler(u, 'itens_roteiro_acao').filter((i) => acoes.has(String(i.acao_id)) && passoVisivel(listaDeTextosJson(String(i.publico ?? '[]')), funcao));
    const feitos = new Set(ler(u, 'execucoes_roteiro_campo', { concluido: 'true' }).filter((e) => e.colaborador_id === pessoa && (e.concluido_em ? dataDeLuanda(new Date(String(e.concluido_em))) : '') === dia).map((e) => String(e.roteiro_item_id)));
    return { total: itens.length, concluidas: itens.filter((i) => feitos.has(String(i.id))).length, pendentes: itens.filter((i) => !feitos.has(String(i.id))).map((i) => ({ id: String(i.id), titulo: txt(i.titulo) })) };
  }

  function dados(u: Usuario) {
    return { trocas: ler(u, 'participantes_voucher'), contagens: ler(u, 'contagens_stock_campo'), faturas: ler(u, 'faturas_troca', { estado: 'EM_REVISAO' }) };
  }
  const funcaoDe = (u: Usuario) => txt(ler(u, 'colaboradores').find((c) => c.id === u.colaborador_id)?.funcao).toUpperCase();

  function meuDiaSupervisor(usuario: Usuario, consulta: { data?: string } = {}) {
    const c = contexto(usuario);
    const hoje = dataDeLuanda();
    const dia = DIA.test(consulta.data ?? '') && String(consulta.data) <= hoje ? String(consulta.data) : hoje;
    const presenca = ler(usuario, 'presencas_supervisor_campo', { data: dia }).find((p) => p.colaborador_id === c.pessoa) ?? null;
    const d = dados(usuario);
    const rota = c.lojas.map((loja) => ({ loja, ...estadoLoja(loja, dia, d), em_curso: !!presenca && txt(presenca.checkin_loja) === loja && !presenca.checkout_em }));
    const ativ = atividades(usuario, c.acoes, c.pessoa, dia, funcaoDe(usuario));
    const trocasTotal = d.trocas.filter((t) => t.colaborador_id === c.pessoa && t.data === dia && t.estado_troca !== 'ANULADA').length;
    const contagensTotal = d.contagens.filter((x) => x.colaborador_id === c.pessoa && x.data === dia).length;
    return {
      data: dia, presenca, rota, atividades: ativ, trocas_total: trocasTotal, contagens_total: contagensTotal, sem_rota: rota.length === 0,
      pendencias: pendenciasDoMeuDia({ checkinEm: presenca ? txt(presenca.checkin_em) || null : null, checkoutEm: presenca ? txt(presenca.checkout_em) || null : null,
        lojasPorVisitar: rota.filter((r) => !r.visitada).length, atividadesPendentes: ativ.pendentes.length, faturasEmRevisao: rota.reduce((s, r) => s + r.faturas_revisao, 0) }),
    };
  }

  function diasAnterioresSupervisor(usuario: Usuario): { dias: DiaAnteriorSupervisor[] } {
    const c = contexto(usuario);
    const presencas = ler(usuario, 'presencas_supervisor_campo').filter((p) => p.colaborador_id === c.pessoa);
    const d = dados(usuario);
    const dias: DiaAnteriorSupervisor[] = [];
    for (const dia of trintaDiasAnteriores(dataDeLuanda())) {
      const visitadas = c.lojas.filter((l) => estadoLoja(l, dia, d).visitada);
      const ativ = atividades(usuario, c.acoes, c.pessoa, dia, funcaoDe(usuario));
      const r = resumoDiaAnterior({
        data: dia, presenca: (presencas.find((p) => p.data === dia) ?? null) as PresencaDia, lojasVisitadas: visitadas,
        lojasFalhadas: c.lojas.filter((l) => !visitadas.includes(l)), atividadesConcluidas: ativ.concluidas, atividadesTotal: ativ.total,
      });
      if (r) dias.push(r);
    }
    return { dias };
  }

  /** Painel da gestão (réplica de painel): supervisores e coordenadores ativos com o estado de hoje; `supervisor_id` filtra uma pessoa. */
  function painelSupervisao(usuario: Usuario, consulta: { supervisor_id?: string } = {}): { data: string; supervisores: LinhaPainelSupervisao[] } {
    if (!pode(usuario, 'arquivar', 'presencas_supervisor_campo')) throw new ErroHttp(403, 'O painel é só para a gestão.');
    const dia = dataDeLuanda();
    const d = dados(usuario);
    const lojas = ler(usuario, 'lojas').filter((l) => l.status === 'ATIVA');
    const presencas = ler(usuario, 'presencas_supervisor_campo', { data: dia });
    const quem = txt(consulta.supervisor_id);
    const linhas = ler(usuario, 'colaboradores')
      .filter((p) => p.status === 'ATIVO' && ['SUPERVISOR', 'COORDENADOR'].includes(txt(p.funcao).toUpperCase()) && (!quem || p.id === quem))
      .map((p): LinhaPainelSupervisao => {
        const rec = presencas.find((x) => x.colaborador_id === p.id);
        const minhas = [...new Set(lojas.filter((l) => l.supervisor_id === p.id).map((l) => txt(l.nome)).filter(Boolean))];
        return {
          colaborador_id: String(p.id), nome: txt(p.nome), funcao: txt(p.funcao), checkin_hora: txt(rec?.checkin_hora), checkout_hora: txt(rec?.checkout_hora),
          checkin_loja: txt(rec?.checkin_loja), checkout_loja: txt(rec?.checkout_loja), lojas_total: minhas.length,
          lojas_visitadas: minhas.filter((l) => estadoLoja(l, dia, d).visitada).length, pendencias: limparPendencias(rec?.pendencias_json),
        };
      });
    return { data: dia, supervisores: ordenarPainelSupervisao(linhas) };
  }
  return { meuDiaSupervisor, diasAnterioresSupervisor, painelSupervisao };
}
