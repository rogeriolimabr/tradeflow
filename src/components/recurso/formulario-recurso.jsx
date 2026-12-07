'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { Carregando } from '@/components/comum/carregando';
import { ErroCarga } from '@/components/comum/erro-carga';
import { EstadoVazio } from '@/components/comum/estado-vazio';
import { DialogoSegredo } from '@/components/comum/dialogo-segredo';
import { SecaoFormulario } from '@/components/recurso/secao-formulario';
import { SeletorEmpresa } from '@/components/app/seletor-empresa';
import { useSessao } from '@/components/app/sessao';
import { useCarregar } from '@/hooks/use-carregar';
import { recursos } from '@/lib/api';
import { RECURSOS, secoesDe } from '@/nucleo/registro';
import { validarRegistro } from '@/nucleo/validacao';
import { pode } from '@/nucleo/permissoes';
import { vazio } from '@/nucleo/texto';
import { rotaFicha, rotaLista } from '@/lib/rotas';

/** Valor guardado -> texto do controlo. */
function paraEntrada(c, v) {
  if (c.tipo === 'booleano') return !!v;
  if (vazio(v)) return '';
  if (['numero', 'inteiro', 'moeda', 'coordenada'].includes(c.tipo)) return String(v).replace('.', ',');
  return String(v);
}

/** Formulário de criação/edição para qualquer cadastro do schema. */
export function FormularioRecurso({ recurso, id }) {
  const { dados: registro, erro, carregando, recarregar } = useCarregar(
    () => (id ? recursos.obter(recurso, id) : Promise.resolve(null)),
    [recurso, id],
  );
  if (id && erro) return <ErroCarga erro={erro} aoTentar={recarregar} />;
  if (id && (carregando || !registro)) return <Carregando linhas={8} />;
  return <Conteudo key={registro?.versao ?? 'novo'} recurso={recurso} registro={registro} />;
}

function Conteudo({ recurso, registro }) {
  const def = RECURSOS[recurso];
  const editando = !!registro;
  const router = useRouter();
  const { usuario, admin, empresaAtiva } = useSessao();

  const editaveis = useMemo(() => def.campos.filter((c) => !c.somenteLeitura && (!c.apenasAdmin || admin)), [def, admin]);
  const inicial = useMemo(
    () => Object.fromEntries(editaveis.map((c) => [c.nome, paraEntrada(c, editando ? registro[c.nome] : c.padrao)])),
    [editaveis, editando, registro],
  );
  const [valores, setValores] = useState(inicial);
  const [empresa, setEmpresa] = useState(registro?.empresa_id ?? empresaAtiva ?? '');
  const [erros, setErros] = useState({});
  const [gravando, setGravando] = useState(false);
  const [segredo, setSegredo] = useState(null);

  // O admin escolhe a empresa ao criar (ou ao dar empresa a um registro que não tinha),
  // salvo se a regra do módulo disser que este registro não pertence a empresa.
  const mostrarEmpresa = admin && def.porEmpresa && (!editando || !registro.empresa_id) && !def.regras.semEmpresa?.(valores);
  const empresaRefs = mostrarEmpresa ? empresa : registro?.empresa_id ?? usuario?.empresa_id ?? '';
  const opcoesPermitidas = Object.fromEntries(editaveis.filter((c) => c.opcoesPermitidas).map((c) => [c.nome, c.opcoesPermitidas(usuario)]));

  if (!pode(usuario, editando ? 'editar' : 'criar', recurso)) {
    return <EstadoVazio titulo="Sem permissão" texto="O seu perfil não pode alterar este cadastro." />;
  }
  if (editando && registro.arquivado) {
    return <EstadoVazio titulo="Registro arquivado" texto="Restaure o registro na ficha antes de editar." />;
  }

  const mudar = (nome, v) => {
    setValores((atual) => ({ ...atual, [nome]: v }));
    setErros((atual) => (atual[nome] ? { ...atual, [nome]: undefined } : atual));
  };

  const secoes = secoesDe(editaveis);

  async function gravar(e) {
    e.preventDefault();
    const entrada = {};
    for (const c of editaveis) if (!editando || valores[c.nome] !== inicial[c.nome]) entrada[c.nome] = valores[c.nome];
    if (mostrarEmpresa && (!editando || empresa !== registro.empresa_id)) entrada.empresa_id = empresa;

    const { erros: locais } = validarRegistro(recurso, entrada, { atual: registro, podeAdmin: admin });
    if (mostrarEmpresa && !empresa) locais.empresa_id = 'Escolha a empresa.';
    if (Object.keys(locais).length) {
      setErros(locais);
      toast.error('Verifique os campos assinalados.');
      return;
    }
    if (editando && !Object.keys(entrada).length) return router.push(rotaFicha(recurso, registro.id));

    setGravando(true);
    try {
      const salvo = editando
        ? await recursos.atualizar(recurso, registro.id, { ...entrada, versao: registro.versao })
        : await recursos.criar(recurso, entrada);
      toast.success(editando ? 'Alterações gravadas.' : `${def.singular} criado(a).`);
      if (salvo._segredo) setSegredo({ ...salvo._segredo, id: salvo.id });
      else router.push(rotaFicha(recurso, salvo.id));
    } catch (falha) {
      setErros(falha.erros ?? {});
      toast.error(falha.message);
    } finally {
      setGravando(false);
    }
  }

  const titulo = editando ? `Editar ${def.singular.toLowerCase()}` : `Novo(a) ${def.singular.toLowerCase()}`;
  const voltar = editando ? rotaFicha(recurso, registro.id) : rotaLista(recurso);
  const campoEmpresa = mostrarEmpresa && (
    <div className="flex flex-col gap-1.5 sm:col-span-2">
      <Label htmlFor="campo-empresa">Empresa<span className="text-destructive" aria-hidden="true">*</span></Label>
      <SeletorEmpresa id="campo-empresa" valor={empresa} aoMudar={(v) => { setEmpresa(v); setErros((x) => ({ ...x, empresa_id: undefined })); }} invalido={!!erros.empresa_id} />
      {erros.empresa_id && <p role="alert" className="text-destructive text-xs">{erros.empresa_id}</p>}
    </div>
  );

  return (
    <>
      <CabecalhoPagina titulo={titulo} descricao={editando ? registro[def.campoTitulo] : def.descricao} voltarPara={voltar} />
      <form onSubmit={gravar} noValidate className="flex flex-col gap-4 pb-24">
        {secoes.map((s, i) => (
          <SecaoFormulario
            key={s.titulo}
            titulo={s.titulo}
            recurso={recurso}
            campos={s.campos}
            valores={valores}
            erros={erros}
            aoMudar={mudar}
            empresaId={empresaRefs}
            refs={registro?._ref}
            extra={i === 0 ? campoEmpresa : null}
            opcoesPermitidas={opcoesPermitidas}
          />
        ))}
        <div className="bg-background/90 fixed inset-x-0 bottom-0 z-20 flex justify-end gap-2 border-t border-dashed p-3 backdrop-blur md:static md:border-0 md:bg-transparent md:p-0">
          <Button type="button" variant="outline" onClick={() => router.push(voltar)}>Cancelar</Button>
          <Button type="submit" disabled={gravando}>{gravando ? <Loader2 className="animate-spin" /> : <Save />} Gravar</Button>
        </div>
      </form>
      <DialogoSegredo dados={segredo} aoFechar={() => router.push(rotaFicha(recurso, segredo.id))} />
    </>
  );
}
