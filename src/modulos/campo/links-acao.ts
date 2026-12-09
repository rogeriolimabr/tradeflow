// Regras puras da validação pública dos links das ações (réplica de diagnosticarLink, resultadoDeMotivo e linkValido de gerirLinksAcao).

export type MotivoLink = 'link_invalido' | 'link_revogado' | 'acao_cancelada' | 'acao_terminada';
export type ResultadoAcesso = 'SESSAO_ABERTA' | 'ACESSO_INVALIDO' | 'LINK_REVOGADO' | 'LINK_EXPIRADO' | 'REDIRECIONADO_MEU_PAINEL';

export type LinkParaDiagnostico = { ativo: boolean; acao_id: string; acao_nome?: string | null };
export type AcaoParaDiagnostico = { status?: string | null; data_fim?: string | null; nome?: string | null };
export type DiagnosticoLink = { motivo: MotivoLink | null; httpCode: 200 | 401 | 410; mensagem: string };

/**
 * Estado do LINK separado do estado da AÇÃO. 401 = token inexistente ou revogado, 410 = ação cancelada ou terminada
 * (concluída, ou data de fim anterior a hoje); 200 = válido. Nunca 404. `hoje` vem do chamador (AAAA-MM-DD).
 */
export function diagnosticarLink(link: LinkParaDiagnostico | null, acao: AcaoParaDiagnostico | null, hoje: string): DiagnosticoLink {
  if (!link) return { motivo: 'link_invalido', httpCode: 401, mensagem: 'Link inválido.' };
  if (!link.ativo) return { motivo: 'link_revogado', httpCode: 401, mensagem: 'Este link foi revogado.' };
  if (!acao) return { motivo: 'link_invalido', httpCode: 401, mensagem: 'Link inválido.' };
  if (acao.status === 'cancelada') return { motivo: 'acao_cancelada', httpCode: 410, mensagem: 'Esta ação foi cancelada. Fala com a coordenação.' };
  const fim = acao.data_fim ? String(acao.data_fim).slice(0, 10) : '';
  if (acao.status === 'concluida' || (fim !== '' && fim < hoje)) return { motivo: 'acao_terminada', httpCode: 410, mensagem: 'Esta ação já terminou.' };
  return { motivo: null, httpCode: 200, mensagem: '' };
}

/** Resultado registado no log para cada motivo de recusa. */
export function resultadoDeMotivo(motivo: MotivoLink): ResultadoAcesso {
  if (motivo === 'link_revogado') return 'LINK_REVOGADO';
  if (motivo === 'link_invalido') return 'ACESSO_INVALIDO';
  return 'LINK_EXPIRADO';
}

/** Um link só vale se estiver ativo e a ação existir e não estiver cancelada (linkValido do Base44). */
export function linkValido(link: LinkParaDiagnostico | null, acao: AcaoParaDiagnostico | null): boolean {
  return link !== null && link.ativo && acao !== null && acao.status !== 'cancelada';
}

/**
 * Token de um link revogado (guardado em marcadores ou cache): mapeia para o link ativo mais recente do mesmo tipo e ação,
 * desde que a ação não esteja cancelada. `ativos` vem do mais recente para o mais antigo.
 */
export function substituirLinkRevogado<L extends LinkParaDiagnostico>(antigo: LinkParaDiagnostico | null, ativos: L[], acao: AcaoParaDiagnostico | null): L | null {
  if (!antigo || antigo.ativo || !acao || acao.status === 'cancelada') return null;
  return ativos.find((l) => l.ativo && l.acao_id === antigo.acao_id) ?? null;
}

/** Contadores do link depois de um acesso registado (registrarAcesso): +1 acesso, último acesso e utilizador (≤ 240). */
export function contadoresDoAcesso(acessosAtuais: number | null | undefined, identificador: string, agora: string): { acessos: number; ultimo_acesso_em: string; ultimo_usuario_email: string } {
  return { acessos: Number(acessosAtuais ?? 0) + 1, ultimo_acesso_em: agora, ultimo_usuario_email: identificador.slice(0, 240) };
}

// ---- Inscrição pública (réplica de status_inscricao e inscrever de gerirLinksAcao) ----
export type VinculoInscricao = { acao_id: string; acao_nome?: string | null; status: string };
export type FichaInscricao = { status?: string | null; status_acesso?: string | null };
export type DadosInscricao = { nome?: string | null; email?: string | null; telefone?: string | null };

/** E-mail normalizado como no Base44: minúsculas, ≤ 240, tem de levar «@». Vazio = inválido. */
export function emailDeInscricao(bruto: string | null | undefined): string {
  const e = String(bruto ?? '').trim().toLowerCase().slice(0, 240);
  return e.includes('@') ? e : '';
}

/** Erro de formulário da inscrição: nome e e-mail válidos obrigatórios (400). */
export function erroDeInscricao(d: DadosInscricao): string | null {
  if (!String(d.nome ?? '').trim() || !emailDeInscricao(d.email)) return 'Nome e e-mail válidos são obrigatórios.';
  return null;
}

/** Vínculo que conta: o primeiro que não está ENCERRADA. */
export function vinculoAberto<V extends { status: string }>(vinculos: V[]): V | null {
  return vinculos.find((v) => v.status !== 'ENCERRADA') ?? null;
}

/**
 * status_inscricao: sem ficha = não inscrito; inscrito = tem vínculo não encerrado com esta ação; liberado só com vínculo ATIVA,
 * ficha `ativa` e acesso não BLOQUEADO/INATIVO.
 */
export function estadoDaInscricao(ficha: FichaInscricao | null, vinculosDaAcao: { status: string }[]): { inscrito: boolean; liberado: boolean } {
  if (!ficha) return { inscrito: false, liberado: false };
  const v = vinculoAberto(vinculosDaAcao);
  const liberado = !!v && v.status === 'ATIVA' && ficha.status === 'ativa' && !['BLOQUEADO', 'INATIVO'].includes(ficha.status_acesso ?? '');
  return { inscrito: !!v, liberado };
}

export type DecisaoInscricao =
  | { tipo: 'RECUSAR'; httpCode: 409; resultado: 'INSCRICAO_DUPLICADA'; erro: string }
  | { tipo: 'CRIAR_RESERVA' | 'MANTER'; httpCode: 200; resultado: 'INSCRICAO_CONCLUIDA'; liberado: boolean; mensagem: string };

/**
 * inscrever: telefone já ligado a outro e-mail = 409; sem vínculo nesta ação e com vínculo noutra = 409 (um vínculo de cada vez);
 * sem vínculo em lado nenhum = cria vínculo RESERVA (aprovação pendente); com vínculo nesta ação mantém e liberta se ATIVA.
 */
export function decidirInscricao(emailPedido: string, fichaExistente: { email?: string | null } | null, vinculosDaAcao: { status: string }[], outrosVinculos: { acao_nome?: string | null }[]): DecisaoInscricao {
  if (fichaExistente && String(fichaExistente.email ?? '').trim().toLowerCase() !== emailPedido) {
    return { tipo: 'RECUSAR', httpCode: 409, resultado: 'INSCRICAO_DUPLICADA', erro: 'Já existe uma ficha com este telefone. Entre com a conta existente ou contacte a gestão.' };
  }
  const existente = vinculoAberto(vinculosDaAcao);
  if (!existente && outrosVinculos.length > 0) {
    return { tipo: 'RECUSAR', httpCode: 409, resultado: 'INSCRICAO_DUPLICADA', erro: `Esta promotora já está vinculada à ação "${outrosVinculos[0]?.acao_nome || 'outra ação'}". Não pode ter dois vínculos ao mesmo tempo.` };
  }
  const liberado = existente?.status === 'ATIVA';
  return { tipo: existente ? 'MANTER' : 'CRIAR_RESERVA', httpCode: 200, resultado: 'INSCRICAO_CONCLUIDA', liberado, mensagem: liberado ? 'Acesso liberado. Faça login para entrar no painel da ação.' : 'Inscrição recebida. O acesso será liberado após aprovação.' };
}
