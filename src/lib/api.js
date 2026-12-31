// Cliente da API usado pelos componentes React.
// Site: mesma origem e cookie HttpOnly. App nativa (decisão D7): endereço da API na Vercel + token Bearer.

/** true quando este código corre dentro da app nativa (build com TF_ALVO=app). */
export const NA_APP = process.env.NEXT_PUBLIC_TF_ALVO === 'app';
const BASE_API = NA_APP ? String(process.env.NEXT_PUBLIC_TF_API ?? '').replace(/\/$/, '') : '';
const CHAVE_TOKEN = 'tf_token';

/** Token da sessão na app nativa (o site nunca o vê: usa cookie HttpOnly). */
export const tokenDaApp = {
  ler: () => { if (!NA_APP) return null; try { return localStorage.getItem(CHAVE_TOKEN); } catch { return null; } },
  guardar: (t) => { if (NA_APP && t) try { localStorage.setItem(CHAVE_TOKEN, t); } catch { /* sem espaço */ } },
  limpar: () => { try { localStorage.removeItem(CHAVE_TOKEN); } catch { /* ignora */ } },
};

export class ErroApi extends Error {
  constructor(status, dados) {
    super(dados?.erro ?? `Erro ${status}`);
    this.status = status;
    this.erros = dados?.erros ?? {};
    this.codigo = dados?.codigo ?? null;
  }
}

export function consulta(parametros = {}) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(parametros)) if (v !== undefined && v !== null && v !== '') p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
}

export async function api(caminho, { metodo = 'GET', corpo } = {}) {
  let resp;
  try {
    const token = tokenDaApp.ler();
    resp = await fetch(`${BASE_API}/api${caminho}`, {
      method: metodo,
      headers: {
        'X-TradeFlow': '1',
        ...(NA_APP ? { 'X-TradeFlow-Cliente': 'app' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
      credentials: NA_APP ? 'omit' : 'same-origin',
      cache: 'no-store',
    });
  } catch {
    throw new ErroApi(0, { erro: 'Sem ligação à internet. O que registar no terreno fica guardado no aparelho e é enviado quando a ligação voltar.' });
  }
  const tipo = resp.headers.get('content-type') ?? '';
  const dados = tipo.includes('application/json') ? await resp.json().catch(() => null) : null;
  if (!resp.ok) {
    const erro = new ErroApi(resp.status, dados);
    if (typeof window !== 'undefined') {
      if (resp.status === 401 && !caminho.startsWith('/auth/')) window.dispatchEvent(new Event('tf:sessao-expirada'));
      if (resp.status === 403 && erro.codigo === 'TROCAR_SENHA') window.dispatchEvent(new Event('tf:trocar-senha'));
    }
    throw erro;
  }
  return dados;
}

const id = (v) => encodeURIComponent(v);

export const recursos = {
  listar: (r, q) => api(`/r/${r}${consulta(q)}`),
  obter: (r, i) => api(`/r/${r}/${id(i)}`),
  opcoes: (r, q) => api(`/r/${r}/opcoes${consulta(q)}`),
  criar: (r, dados) => api(`/r/${r}`, { metodo: 'POST', corpo: dados }),
  atualizar: (r, i, dados) => api(`/r/${r}/${id(i)}`, { metodo: 'PATCH', corpo: dados }),
  arquivar: (r, i) => api(`/r/${r}/${id(i)}/arquivar`, { metodo: 'POST' }),
  restaurar: (r, i) => api(`/r/${r}/${id(i)}/restaurar`, { metodo: 'POST' }),
  excluir: (r, i) => api(`/r/${r}/${id(i)}`, { metodo: 'DELETE' }),
  importar: (r, dados) => api(`/r/${r}/importar`, { metodo: 'POST', corpo: dados }),
  acao: (r, i, chave) => api(`/r/${r}/${id(i)}/acoes/${encodeURIComponent(chave)}`, { metodo: 'POST' }),
  urlExportar: (r, q) => `/api/r/${r}/exportar${consulta(q)}`,
};

export const contas = {
  trocarSenha: (atual, nova) => api('/auth/senha', { metodo: 'POST', corpo: { atual, nova } }),
  entrar: async (email, senha) => {
    const r = await api('/auth/entrar', { metodo: 'POST', corpo: { email, senha } });
    if (r?.token) tokenDaApp.guardar(r.token);
    return r;
  },
};

export const painel = (q) => api(`/painel${consulta(q)}`);
export const historico = (q) => api(`/auditoria${consulta(q)}`);

/** TradeFlow Campo: dia de trabalho (para guardar offline) e envio da fila feita sem internet. */
export const campo = {
  hoje: (q) => api(`/campo/hoje${consulta(q)}`),
  sincronizar: (operacoes) => api('/campo/sincronizar', { metodo: 'POST', corpo: { operacoes } }),
  relatorio: (q) => api(`/campo/relatorio${consulta(q)}`),
  inicioSupervisor: (q) => api(`/campo/inicio-supervisor${consulta(q)}`),
  meuDiaSupervisor: (q) => api(`/campo/meu-dia-supervisor${consulta(q)}`),
  perguntasQuiz: (q) => api(`/campo/quiz/perguntas${consulta(q)}`),
};

/** Imagens enviadas (fotos): devolvem { valor: 'arq:<empresa>/<nome>' } para gravar no registro. */
export const arquivos = {
  enviar: (dados, empresaId) => api('/arquivos', { metodo: 'POST', corpo: { dados, empresa_id: empresaId } }),
};

/** Endereço que o navegador consegue abrir para um valor de campo "imagem" (ou null). */
export function urlImagem(valor) {
  const v = String(valor ?? '');
  if (v.startsWith('arq:')) return `${BASE_API}/api/arquivos/${v.slice(4).split('/').map(encodeURIComponent).join('/')}`;
  return /^https:\/\//.test(v) ? v : null;
}

/** QUERO e KubuKa: pedido completo por canal e saldos de stock. */
export const quero = {
  criarPedido: (corpo) => api('/quero/pedidos', { metodo: 'POST', corpo }),
  /** Apuramento das metas comerciais do mês (mes AAAA-MM, vendedor_id opcional). */
  metas: (q) => api(`/quero/metas${consulta(q)}`),
  /** Venda direta (só a gestão): pedido, stock, entrega e venda no mesmo ato; reenvio com o mesmo request_id não duplica. */
  vendaDireta: (corpo) => api('/quero/venda-direta', { metodo: 'POST', corpo }),
  /** Cancelamento em lote de vendas confirmadas (modo prever | lote; só admin/gestor). */
  cancelarLote: (corpo) => api('/quero/cancelar-lote', { metodo: 'POST', corpo }),
  /** Devolução de cliente com várias linhas (só o conforme repõe stock; reenvio com o mesmo request_id não repete). */
  recebedoresDevolucao: (q) => api(`/quero/devolucao-cliente/recebedores${consulta(q)}`),
  devolucaoCliente: (corpo) => api('/quero/devolucao-cliente', { metodo: 'POST', corpo }),
  /** Reconciliação de anulações (modo prever | executar; só admin/gestor). */
  reconciliarAnulacoes: (corpo) => api('/quero/reconciliar', { metodo: 'POST', corpo }),
};
export const kubuka = {
  saldos: (q) => api(`/kubuka/saldos${consulta(q)}`),
};

/** CRM: portal do cliente (modulo opcional; preview=true e conta_id só para a administração). */
export const crm = {
  portal: (q) => api(`/crm/portal${consulta(q)}`),
  /** Importar salão sem duplicar (corpo validado no servidor: nome ou telefone; completa só campos vazios do duplicado). */
  importarSalao: (corpo) => api('/crm/importar-salao', { metodo: 'POST', corpo }),
};

/** Organização: ranking MAIS_ATIVO de uma campanha (campanha_id) e dossiê executivo da empresa. */
export const organizacao = {
  ranking: (q) => api(`/organizacao/ranking${consulta(q)}`),
  dossie: (q) => api(`/organizacao/dossie${consulta(q)}`),
  minhaCarteira: (q) => api(`/organizacao/minha-carteira${consulta(q)}`),
  pedirRecarga: (dados) => api('/organizacao/minha-carteira/recarga', { metodo: 'POST', corpo: dados }),
  carteiraPrimeiroMes: (dados) => api('/organizacao/carteira-primeiro-mes', { metodo: 'POST', corpo: dados }),
  debitarCarteiras: () => api('/organizacao/debitar-carteiras', { metodo: 'POST' }),
  /** Candidatura por vídeo: liga o post da rede social à campanha (corpo {post_id, campanha_id}). */
  candidatarVideo: (corpo) => api('/organizacao/candidatar-video', { metodo: 'POST', corpo }),
};
