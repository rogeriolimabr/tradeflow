'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CabecalhoPagina } from '@/components/comum/cabecalho-pagina';
import { FormularioSenha } from '@/components/app/formulario-senha';
import { useSessao } from '@/components/app/sessao';
import { rotuloPapel } from '@/nucleo/registro';

/** Dados do próprio usuário e troca de senha. */
export function PaginaConta() {
  const { usuario } = useSessao();
  const papel = rotuloPapel(usuario.papel);
  return (
    <>
      <CabecalhoPagina titulo="Minha conta" />
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="gap-4">
          <CardHeader><CardTitle>Dados de acesso</CardTitle></CardHeader>
          <CardContent>
            <dl className="flex flex-col gap-3 text-sm">
              <div><dt className="text-muted-foreground text-xs">Nome</dt><dd>{usuario.nome}</dd></div>
              <div><dt className="text-muted-foreground text-xs">E-mail</dt><dd>{usuario.email}</dd></div>
              <div><dt className="text-muted-foreground text-xs">Papel</dt><dd>{papel}</dd></div>
              <div><dt className="text-muted-foreground text-xs">Empresa</dt><dd>{usuario.empresa?.nome ?? 'Todas (administrador)'}</dd></div>
            </dl>
          </CardContent>
        </Card>
        <Card className="gap-4">
          <CardHeader><CardTitle>Trocar senha</CardTitle></CardHeader>
          <CardContent><FormularioSenha /></CardContent>
        </Card>
      </div>
    </>
  );
}
