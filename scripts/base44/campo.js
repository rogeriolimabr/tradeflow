// Histórico de campo do Base44 → módulo Campo (visitas, fotos, levantamentos, ponto, roteiros).
// Nada é inventado: stock, preço e quantidades vazias ficam NULL; duplicados antigos ficam
// arquivados a apontar para o original; o que não se liga fica em origem_externa com o motivo.
import { avaliarCheckin, instanteDeLuanda, minutosEntre } from '../../src/modulos/campo/regras.js';
import { soDigitos } from './ligacoes.js';
import { isoBase44, numeroOuNulo, textoOuNulo, dataOuNula } from './registos.js';

const STATUS_VISITA = { CONCLUIDO: 'CONCLUIDA', ATRASADO: 'ATRASADA', PENDENTE: 'PENDENTE' };
const MODO = { TENHO_CELULAR: 'CELULAR', SEM_INTERNET: 'SEM_INTERNET', SEM_CELULAR_FOTO_SUPERVISOR: 'SEM_CELULAR' };
const TIPOS_FOTO = ['FACHADA', 'ANTES', 'DEPOIS', 'PONTO_EXTRA', 'CONCORRENTE', 'PROVA', 'ANEXO'];
const FOTOS_DO_CHECK = { foto_fachada: 'FACHADA', foto_antes: 'ANTES', foto_depois: 'DEPOIS', foto_prova: 'PROVA', foto_concorrente: 'CONCORRENTE', foto_ponto_extra: 'PONTO_EXTRA' };
const DIAS = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'];
const porData = (a, b) => String(a.created_date).localeCompare(String(b.created_date));
/** Endereço de foto aproveitável (os "offline:N" eram fotos que nunca chegaram ao servidor). */
const urlFoto = (v) => (typeof v === 'string' && v.trim() && !v.startsWith('offline:') ? v.trim() : null);
const clientIds = new Set();
const clientIdUnico = (empresa, v) => {
  const k = `${empresa}|${v}`;
  if (!textoOuNulo(v) || clientIds.has(k)) return null;
  clientIds.add(k);
  return v;
};

export function importarCampo({ store, gravar, ligacoes, dados, empresas }) {
  const visitaDe = new Map(); // id Base44 → visita do TradeFlow

  // ---- Visitas (CheckDiario)
  for (const c of [...dados.CheckDiario].sort(porData)) {
    const antes = gravar.anterior('CheckDiario', c.id);
    if (antes) { if (antes.registro_id) visitaDe.set(c.id, store.obter('visitas', antes.registro_id)); continue; }
    const empresa = c.cliente_id;
    if (!empresas.has(empresa) || !dataOuNula(c.data)) {
      gravar.origem('CheckDiario', c.id, { situacao: 'NAO_IMPORTADO', motivo: 'Sem empresa ou data válida.', dados: c });
      continue;
    }
    const loja = ligacoes.loja(empresa, c.loja_id, c.loja);
    const lat = numeroOuNulo(c.geo_lat);
    const lng = numeroOuNulo(c.geo_lng);
    const temGps = lat !== null && lng !== null;
    const checkin = instanteDeLuanda(c.data, c.hora_chegada) ?? isoBase44(c.created_date);
    const checkout = instanteDeLuanda(c.data, c.hora_saida);
    const duracao = numeroOuNulo(c.duracao_minutos);
    const v = gravar.inserir('visitas', {
      id: c.id,
      empresa_id: empresa,
      loja_id: loja?.id ?? null,
      colaborador_id: ligacoes.pessoa(empresa, c.repositor_id, c.repositor) ?? ligacoes.pessoa(empresa, c.preenchido_por_id, c.preenchido_por_nome),
      supervisor_id: ligacoes.pessoa(empresa, c.supervisor_id, c.supervisor),
      data: c.data,
      status: STATUS_VISITA[c.status_geral] ?? 'PENDENTE',
      modo: MODO[c.tipo_preenchimento] ?? 'CELULAR',
      checkin_em: checkin,
      checkout_em: checkout,
      checkin_lat: temGps ? lat : null,
      checkin_lng: temGps ? lng : null,
      checkin_precisao_m: numeroOuNulo(c.gps_precisao_m),
      ...(temGps ? avaliarCheckin(loja, lat, lng) : { distancia_loja_m: null, dentro_raio: null }),
      motivo_fora_raio: textoOuNulo(c.gps_motivo),
      loja_fechada: !!c.loja_fechada,
      motivo_loja_fechada: textoOuNulo(c.motivo_fechada),
      duracao_minutos: duracao && duracao > 0 ? Math.round(duracao) : minutosEntre(checkin, checkout),
      observacoes: textoOuNulo(c.observacao),
      dispositivo_em: textoOuNulo(c.timestamp_dispositivo) && !Number.isNaN(Date.parse(c.timestamp_dispositivo)) ? new Date(c.timestamp_dispositivo).toISOString() : null,
      client_id: clientIdUnico(empresa, c.client_write_id),
    }, { entidade: 'CheckDiario', origemId: c.id, dados: c, criadoEm: isoBase44(c.created_date) });
    visitaDe.set(c.id, v);
  }

  // ---- Fotos (FotoCheck + endereços que só existiam dentro do CheckDiario)
  const fotoChave = (visita, url) => `${visita}|${url}`;
  const fotosVistas = new Set(store.todos('fotos_visita').filter((f) => f.visita_id && f.url_origem).map((f) => fotoChave(f.visita_id, f.url_origem)));
  function inserirFoto(entidade, origemId, bruto, foto) {
    const visita = foto.visita_id;
    if (visita && foto.url_origem && fotosVistas.has(fotoChave(visita, foto.url_origem))) {
      gravar.origem(entidade, origemId, { situacao: 'NAO_IMPORTADO', motivo: 'Foto repetida na mesma visita.', dados: bruto });
      return;
    }
    if (visita && foto.url_origem) fotosVistas.add(fotoChave(visita, foto.url_origem));
    gravar.inserir('fotos_visita', foto, { entidade, origemId, dados: bruto, criadoEm: isoBase44(bruto.created_date) });
  }
  for (const f of [...dados.FotoCheck].sort(porData)) {
    if (gravar.anterior('FotoCheck', f.id)) continue;
    const visita = visitaDe.get(f.check_diario_id) ?? null;
    const empresa = visita?.empresa_id ?? f.cliente_id;
    const url = urlFoto(f.foto_url);
    if (!empresas.has(empresa) || !url) {
      gravar.origem('FotoCheck', f.id, { situacao: 'NAO_IMPORTADO', motivo: url ? 'Sem empresa reconhecida.' : 'Foto sem endereço (nunca foi enviada).', dados: f });
      continue;
    }
    const lat = numeroOuNulo(f.geo_lat);
    const lng = numeroOuNulo(f.geo_lng);
    inserirFoto('FotoCheck', f.id, f, {
      id: f.id,
      empresa_id: empresa,
      visita_id: visita?.id ?? null,
      loja_id: visita?.loja_id ?? null,
      colaborador_id: visita?.colaborador_id ?? ligacoes.pessoa(empresa, f.promotor_id, f.promotor_nome),
      tipo: TIPOS_FOTO.includes(f.tipo) ? f.tipo : 'ANEXO',
      arquivo_tipo: String(f.arquivo_tipo ?? 'imagem').toUpperCase(),
      url_origem: url,
      tirada_em: instanteDeLuanda(f.data, f.hora) ?? isoBase44(f.created_date),
      latitude: lat !== null && lng !== null ? lat : null,
      longitude: lat !== null && lng !== null ? lng : null,
      classificacao_exposicao: textoOuNulo(f.classificacao_exposicao),
      estado_exposicao: textoOuNulo(f.estado_exposicao),
      descricao: [textoOuNulo(f.descricao), textoOuNulo(f.observacao_gestor)].filter(Boolean).join('\n') || null,
    });
  }
  for (const c of dados.CheckDiario) {
    const visita = visitaDe.get(c.id);
    if (!visita) continue;
    for (const [campo, tipo] of Object.entries(FOTOS_DO_CHECK)) {
      const url = urlFoto(c[campo]);
      const origemId = `${c.id}:${campo}`;
      if (!url || gravar.anterior('CheckDiario.foto', origemId)) continue;
      inserirFoto('CheckDiario.foto', origemId, { created_date: c.created_date, check_diario_id: c.id, campo, url }, {
        empresa_id: visita.empresa_id, visita_id: visita.id, loja_id: visita.loja_id, colaborador_id: visita.colaborador_id,
        tipo, arquivo_tipo: 'IMAGEM', url_origem: url, tirada_em: visita.checkin_em,
      });
    }
  }

  // ---- Levantamentos (CheckItem): o mesmo produto 2x na mesma visita → o 2.º fica arquivado como duplicado
  const ativos = new Map(store.todos('levantamentos').filter((l) => !l.arquivado && l.visita_id && l.produto_id).map((l) => [`${l.visita_id}|${l.produto_id}`, l.id]));
  for (const i of [...dados.CheckItem].sort(porData)) {
    if (gravar.anterior('CheckItem', i.id)) continue;
    const visita = visitaDe.get(i.check_diario_id) ?? null;
    const empresa = visita?.empresa_id ?? i.cliente_id;
    if (!empresas.has(empresa)) {
      gravar.origem('CheckItem', i.id, { situacao: 'NAO_IMPORTADO', motivo: 'Sem empresa reconhecida.', dados: i });
      continue;
    }
    const produto = ligacoes.produto(empresa, i.produto, i.ean_bipado);
    const chave = visita && produto ? `${visita.id}|${produto.id}` : null;
    const original = chave ? ativos.get(chave) : null;
    const frentes = numeroOuNulo(i.frente);
    const l = gravar.inserir('levantamentos', {
      id: i.id,
      empresa_id: empresa,
      visita_id: visita?.id ?? null,
      loja_id: visita?.loja_id ?? ligacoes.loja(empresa, i.loja_id, i.loja)?.id ?? null,
      colaborador_id: visita?.colaborador_id ?? null,
      data: visita?.data ?? String(i.created_date ?? '').slice(0, 10) ?? null,
      produto_id: produto?.id ?? null,
      produto_descricao: produto ? null : (textoOuNulo(i.produto) ?? 'Produto sem nome no sistema antigo'),
      ean_lido: soDigitos(i.ean_bipado) || null,
      situacao: i.status,
      situacao_anterior: textoOuNulo(i.status_anterior),
      estoque_qtd: numeroOuNulo(i.estoque_qtd),
      frentes: frentes === null ? null : Math.round(frentes),
      preco_kz: numeroOuNulo(i.preco),
      validade: dataOuNula(i.validade),
      fora_sortido: typeof i.fora_sortido === 'boolean' ? i.fora_sortido : null,
      arquivado: !!original,
      duplicado_de: original ?? null,
      client_id: clientIdUnico(empresa, i.client_write_id),
    }, { entidade: 'CheckItem', origemId: i.id, dados: i, criadoEm: isoBase44(i.created_date) });
    if (chave && !original) ativos.set(chave, l.id);
  }

  // ---- Ponto digital: por colaborador e dia fica válido o registo real (app/manual) mais antigo
  const validos = new Map(store.todos('ponto').filter((p) => !p.arquivado && !p.anulado && !['DUPLICADA', 'INVALIDADA'].includes(p.situacao)).map((p) => [`${p.colaborador_id}|${p.data}`, p.id]));
  const prioridade = (p) => (p.origem === 'AUTOMATICO' ? 1 : 0);
  for (const p of [...dados.PontoDigital].sort((a, b) => prioridade(a) - prioridade(b) || porData(a, b))) {
    if (gravar.anterior('PontoDigital', p.id)) continue;
    const colab = ligacoes.pessoa(p.cliente_id, p.colaborador_id, p.colaborador_nome) ?? ligacoes.pessoa(null, p.colaborador_id, p.colaborador_nome)
      ?? ligacoes.pessoa(null, p.ficha_id, null);
    const empresa = colab ? ligacoes.empresaDaPessoa(colab) : null;
    if (!colab || !dataOuNula(p.data)) {
      gravar.origem('PontoDigital', p.id, { situacao: 'NAO_IMPORTADO', motivo: 'Colaborador não reconhecido no TradeFlow.', dados: p });
      continue;
    }
    const anulado = !!p.anulado;
    const conta = !anulado && !['DUPLICADA', 'INVALIDADA'].includes(p.status);
    const chave = `${colab}|${p.data}`;
    const original = conta ? validos.get(chave) : null;
    const lat = numeroOuNulo(p.gps_lat);
    const lng = numeroOuNulo(p.gps_lng);
    const r = gravar.inserir('ponto', {
      id: p.id,
      empresa_id: empresa,
      colaborador_id: colab,
      loja_id: ligacoes.loja(empresa, null, p.loja_nome)?.id ?? null,
      data: p.data,
      tipo: p.tipo,
      situacao: p.status,
      origem: p.origem,
      entrada_em: instanteDeLuanda(p.data, p.hora_entrada),
      saida_em: instanteDeLuanda(p.data, p.hora_saida),
      horas_trabalhadas: numeroOuNulo(p.horas_trabalhadas),
      latitude: lat !== null && lng !== null ? lat : null,
      longitude: lat !== null && lng !== null ? lng : null,
      foto_entrada: urlFoto(p.foto_entrada_url),
      foto_saida: urlFoto(p.foto_saida_url),
      anulado,
      motivo_anulacao: anulado ? (textoOuNulo(p.anulado_motivo) ?? 'Anulado no sistema antigo sem motivo registado.') : null,
      observacoes: textoOuNulo(p.observacao),
      arquivado: !!original,
      duplicado_de: original ?? null,
    }, { entidade: 'PontoDigital', origemId: p.id, dados: p, criadoEm: isoBase44(p.created_date) });
    if (conta && !original) validos.set(chave, r.id);
  }

  // ---- Roteiros fixos ativos: uma linha por promotor × dia × loja
  for (const [id, empresa, promotor, , desde, dias, obs] of dados.RoteiroFixo) {
    const colab = ligacoes.pessoa(empresa, promotor, null);
    for (const [dia, lojas] of Object.entries(dias).flatMap(([d, l]) => (d === '*' ? DIAS.map((x) => [x, l]) : [[d, l]]))) {
      lojas.forEach((lojaId, i) => {
        const origemId = `${id}:${dia}:${lojaId}`;
        if (gravar.anterior('RoteiroFixo', origemId)) return;
        const bruto = { roteiro_id: id, empresa_id: empresa, promotor_id: promotor, dia_semana: dia, loja_id: lojaId, vigente_desde: desde, observacao: obs };
        const loja = ligacoes.loja(empresa, lojaId, null);
        if (!colab || !loja) {
          gravar.origem('RoteiroFixo', origemId, { situacao: 'NAO_IMPORTADO', motivo: colab ? 'Loja não encontrada.' : 'Promotor não reconhecido.', dados: bruto });
          return;
        }
        gravar.inserir('roteiros', {
          empresa_id: empresa, colaborador_id: colab, loja_id: loja.id, dia_semana: dia, ordem: i + 1,
          vigente_desde: dataOuNula(desde), ativo: true, observacoes: textoOuNulo(obs),
        }, { entidade: 'RoteiroFixo', origemId, dados: bruto, criadoEm: null });
      });
    }
  }
}
