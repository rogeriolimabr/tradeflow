'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Carregando } from '@/components/comum/carregando';
import { MenuLateral } from '@/components/app/menu-lateral';
import { AlternarTema } from '@/components/app/alternar-tema';
import { SeletorEmpresa } from '@/components/app/seletor-empresa';
import { FormularioSenha } from '@/components/app/formulario-senha';
import { useSessao } from '@/components/app/sessao';
import { useNavegacao } from '@/components/app/use-navegacao';
import { FaixaVerComo } from '@/components/app/ver-como';
import { BuscaRapida } from '@/components/app/busca-rapida';
import { NavegacaoInferior } from '@/components/inicio/navegacao-inferior';

/** Moldura da área autenticada: menu lateral, barra superior e troca obrigatória de senha. */
export function Casca({ children }) {
  const { usuario, carregando, semLigacao, admin, empresaAtiva, setEmpresaContexto, recarregar } = useSessao();
  const [menuAberto, setMenuAberto] = useState(false);
  const navegacao = useNavegacao();

  if (carregando || !usuario) return <div className="mx-auto max-w-md p-10"><Carregando linhas={4} /></div>;

  if (usuario.deve_trocar_senha) {
    return (
      <main className="grid min-h-dvh place-items-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Crie a sua senha</CardTitle>
            <CardDescription>Está a usar uma senha temporária. Escolha uma senha pessoal para continuar.</CardDescription>
          </CardHeader>
          <CardContent><FormularioSenha rotuloBotao="Guardar e entrar" aoConcluir={recarregar} /></CardContent>
        </Card>
      </main>
    );
  }

  return (
    <>
    <FaixaVerComo />
    <div className="flex min-h-dvh">
      <a href="#conteudo" className="bg-primary text-primary-foreground sr-only z-50 rounded-md px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Saltar para o conteúdo</a>
      <aside className="bg-sidebar sticky top-0 hidden h-dvh w-64 shrink-0 border-r lg:block"><MenuLateral /></aside>
      <Sheet open={menuAberto} onOpenChange={setMenuAberto}>
        <SheetContent side="left" className="bg-sidebar p-0">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Navegação do TradeFlow</SheetDescription>
          <MenuLateral aoNavegar={() => setMenuAberto(false)} />
        </SheetContent>
      </Sheet>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="bg-background/85 sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-dashed px-3 backdrop-blur sm:px-6">
          {admin ? (
            <SeletorEmpresa className="w-full max-w-64 min-w-0" valor={empresaAtiva} aoMudar={setEmpresaContexto} rotuloVazio="Todas as empresas" />
          ) : (
            <span className="truncate text-sm font-medium">{usuario.empresa?.nome_curto ?? usuario.empresa?.nome}</span>
          )}
          <div className="flex-1" />
          <BuscaRapida grupos={navegacao.grupos} />
          <AlternarTema />
        </header>
        {semLigacao && (
          <p role="status" className="bg-alerta/15 border-b border-dashed px-4 py-2 text-center text-sm sm:px-6">
            Sem internet. Está a usar a última sessão guardada neste aparelho; os registos do terreno ficam na fila e são enviados quando a ligação voltar.
          </p>
        )}
        <main id="conteudo" className="mx-auto w-full max-w-7xl flex-1 p-4 pb-28 sm:p-6 sm:pb-28 lg:pb-6">{children}</main>
        <NavegacaoInferior itens={navegacao.atalhos} aoAbrirMenu={() => setMenuAberto(true)} />
      </div>
    </div>
    </>
  );
}
