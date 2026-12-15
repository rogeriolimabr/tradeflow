import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convitesAtrasados, pessoasPorFuncao, resumoEquipa } from '../src/modulos/organizacao/equipa-ecra.ts';

const lista = [
  { id: '1', nome: 'A', funcao: 'ADMIN', estado_convite: 'ACEITE', estado_acesso: 'ATIVO' },
  { id: '2', nome: 'B', funcao: 'VENDEDOR', estado_convite: 'PENDENTE', estado_acesso: 'A_CONFIGURAR', convite_expira_em: '2026-12-10T10:00:00Z' },
  { id: '3', nome: 'C', funcao: 'VENDEDOR', estado_convite: 'POR_CONVIDAR', estado_acesso: 'A_CONFIGURAR' },
  { id: '4', nome: 'D', funcao: 'MOTORISTA', estado_convite: 'EXPIRADO', estado_acesso: 'A_CONFIGURAR' },
  { id: '5', nome: 'E', funcao: 'VENDEDOR', estado_convite: 'ACEITE', estado_acesso: 'INATIVO' },
  { id: '6', nome: 'F', funcao: 'VENDEDOR', estado_convite: 'PENDENTE', estado_acesso: 'A_CONFIGURAR', arquivado: true },
];

test('equipa: resumo conta convites e acessos; arquivados ficam fora', () => {
  assert.deepEqual(resumoEquipa(lista), { total: 5, acessoAtivo: 1, acessoInativo: 1, porConfigurar: 3, porConvidar: 2, convitesPendentes: 1, convitesExpirados: 1 });
});

test('equipa: acesso inativo com convite expirado não conta como por convidar', () => {
  const r = resumoEquipa([{ id: 'x', estado_convite: 'EXPIRADO', estado_acesso: 'INATIVO' }]);
  assert.equal(r.porConvidar, 0);
});

test('equipa: pessoas por função, maior primeiro, sem arquivados nem funções em branco repetidas', () => {
  assert.deepEqual(pessoasPorFuncao([...lista, { id: '7', funcao: ' ' }]), [
    { funcao: 'VENDEDOR', n: 3 }, { funcao: 'ADMIN', n: 1 }, { funcao: 'MOTORISTA', n: 1 }, { funcao: 'SEM_FUNCAO', n: 1 },
  ]);
});

test('equipa: convite pendente com prazo passado é atrasado; sem prazo ou prazo futuro não', () => {
  const agora = new Date('2026-12-15T00:00:00Z');
  assert.deepEqual(convitesAtrasados(lista, agora).map((c) => c.id), ['2']);
  assert.equal(convitesAtrasados([{ id: 'p', estado_convite: 'PENDENTE', convite_expira_em: '2026-12-20T00:00:00Z' }, { id: 'q', estado_convite: 'PENDENTE' }], agora).length, 0);
});
