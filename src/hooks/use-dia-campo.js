'use client';

// Estado do dia de trabalho no telemóvel, a funcionar com ou sem internet.
// Cada ação: (1) atualiza o ecrã e a cópia local na hora, (2) entra na fila, (3) tenta enviar.
// As regras (raio, unicidade, permissões) são decididas pelo servidor quando a fila chega.
import { useCallback, useEffect, useRef, useState } from 'react';
import { campo, arquivos } from '@/lib/api';
import { lerCache, guardarCache } from '@/lib/armazem-local';
import { adicionarOperacao, sincronizarFila, resumoFila, novoClientId, referenciaLocal, descartarOperacao } from '@/lib/fila-offline';

const INTERVALO_MS = 60000;

export function useDiaCampo(usuarioId) {
  const chave = `campo:dia:${usuarioId}`;
  const [dia, setDia] = useState(null);
  const [fila, setFila] = useState({ pendentes: 0, falhas: [], deOutros: 0 });
  const [estado, setEstado] = useState({ online: true, enviando: false, erro: null, origem: null });
  const diaRef = useRef(null);
  const ocupado = useRef(false);

  const mudarDia = useCallback(async (fn) => {
    const novo = fn(structuredClone(diaRef.current));
    diaRef.current = novo;
    setDia(novo);
    await guardarCache(chave, novo);
  }, [chave]);

  const carregar = useCallback(async () => {
    try {
      const d = await campo.hoje();
      diaRef.current = d;
      setDia(d);
      await guardarCache(chave, d);
      setEstado((e) => ({ ...e, origem: 'servidor', erro: null }));
    } catch (e) {
      const local = await lerCache(chave);
      if (local) { diaRef.current = local; setDia(local); }
      setEstado((x) => ({ ...x, origem: local ? 'local' : null, erro: local ? null : e.message }));
    }
  }, [chave]);

  const enviar = useCallback(async () => {
    if (ocupado.current) return;
    ocupado.current = true;
    setEstado((e) => ({ ...e, enviando: true }));
    try {
      const r = await sincronizarFila({ usuarioId, enviarImagem: (d) => arquivos.enviar(d), enviarLote: (ops) => campo.sincronizar(ops) });
      setFila({ pendentes: r.pendentes, falhas: r.falhas, deOutros: r.deOutros });
      setEstado((e) => ({ ...e, online: !r.semRede, enviando: false, erro: null }));
      if (!r.semRede && r.pendentes === 0 && r.enviadas > 0) await carregar();
    } catch (e) {
      setEstado((x) => ({ ...x, enviando: false, erro: e.message }));
    } finally {
      ocupado.current = false;
    }
  }, [carregar, usuarioId]);

  useEffect(() => {
    carregar().then(async () => { setFila(await resumoFila(usuarioId)); enviar(); });
    const aoVoltar = () => { setEstado((e) => ({ ...e, online: true })); enviar(); };
    const aoCair = () => setEstado((e) => ({ ...e, online: false }));
    window.addEventListener('online', aoVoltar);
    window.addEventListener('offline', aoCair);
    const t = setInterval(enviar, INTERVALO_MS);
    return () => { window.removeEventListener('online', aoVoltar); window.removeEventListener('offline', aoCair); clearInterval(t); };
  }, [carregar, enviar, usuarioId]);

  const registar = useCallback(async (op, alterarDia) => {
    await adicionarOperacao(op, usuarioId);
    if (alterarDia) await mudarDia(alterarDia);
    setFila(await resumoFila(usuarioId));
    enviar();
  }, [mudarDia, enviar, usuarioId]);

  const agora = () => new Date().toISOString();
  const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

  const acoes = {
    checkin: ({ loja, posicao, motivo }) => {
      const cid = novoClientId('vis');
      const dados = {
        loja_id: loja.id, checkin_em: agora(), dispositivo_em: agora(), modo: offline() ? 'SEM_INTERNET' : 'CELULAR',
        checkin_lat: posicao?.latitude, checkin_lng: posicao?.longitude, checkin_precisao_m: posicao?.precisao, motivo_fora_raio: motivo || undefined,
      };
      const visita = { ...dados, id: referenciaLocal(cid), status: 'EM_CURSO', data: diaRef.current.data, _local: true, _levantados: {}, _fotos: [] };
      return registar({ recurso: 'visitas', acao: 'criar', client_id: cid, dados }, (d) => ({ ...d, visita_aberta: visita, visitas: [...d.visitas, visita] }));
    },
    levantar: ({ produto, situacao, estoque_qtd, frentes, preco_kz }) => {
      const v = diaRef.current.visita_aberta;
      const dados = { visita_id: v.id, produto_id: produto.id, situacao, estoque_qtd, frentes, preco_kz };
      return registar({ recurso: 'levantamentos', acao: 'criar', client_id: novoClientId('lev'), dados },
        (d) => ({ ...d, visita_aberta: { ...d.visita_aberta, _levantados: { ...d.visita_aberta._levantados, [produto.id]: situacao } } }));
    },
    foto: ({ tipo, dataUrl, posicao }) => {
      const v = diaRef.current.visita_aberta;
      const dados = { visita_id: v.id, tipo, tirada_em: agora(), latitude: posicao?.latitude, longitude: posicao?.longitude };
      return registar({ recurso: 'fotos_visita', acao: 'criar', client_id: novoClientId('fot'), dados, imagens: { arquivo: dataUrl } },
        (d) => ({ ...d, visita_aberta: { ...d.visita_aberta, _fotos: [...new Set([...d.visita_aberta._fotos, tipo])] } }));
    },
    checkout: ({ posicao, observacoes, lojaFechada, motivoLojaFechada }) => {
      const v = diaRef.current.visita_aberta;
      const dados = { checkout_em: agora(), checkout_lat: posicao?.latitude, checkout_lng: posicao?.longitude, observacoes: observacoes || undefined, loja_fechada: lojaFechada || undefined, motivo_loja_fechada: motivoLojaFechada || undefined };
      return registar({ recurso: 'visitas', acao: 'editar', id: v.id, dados },
        (d) => ({ ...d, visita_aberta: null, visitas: d.visitas.map((x) => (x.id === v.id ? { ...x, ...dados, status: 'CONCLUIDA' } : x)) }));
    },
    pontoEntrada: ({ posicao, dataUrl }) => {
      const cid = novoClientId('pto');
      const dados = { entrada_em: agora(), latitude: posicao?.latitude, longitude: posicao?.longitude };
      return registar({ recurso: 'ponto', acao: 'criar', client_id: cid, dados, imagens: dataUrl ? { foto_entrada: dataUrl } : undefined },
        (d) => ({ ...d, ponto: { ...dados, id: referenciaLocal(cid), tipo: 'NORMAL', _local: true } }));
    },
    pontoSaida: ({ posicao, dataUrl }) => {
      const p = diaRef.current.ponto;
      const dados = { saida_em: agora() };
      return registar({ recurso: 'ponto', acao: 'editar', id: p.id, dados, imagens: dataUrl ? { foto_saida: dataUrl } : undefined },
        (d) => ({ ...d, ponto: { ...d.ponto, ...dados, _posicao_saida: posicao ?? null } }));
    },
    descartar: async (seq) => { await descartarOperacao(seq); setFila(await resumoFila(usuarioId)); },
    enviar,
    recarregar: carregar,
  };

  return { dia, fila, estado, acoes };
}
