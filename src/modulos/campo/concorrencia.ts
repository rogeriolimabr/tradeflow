// Produtos da concorrência: verificação de duplicado (réplica de cadastrarProdutoConcorrente do Base44).

// tipo-unknown: registos do armazenamento e corpos de pedido; os campos lidos viram texto em `normalizar`
export type ProdutoConcorrenteBase = Record<string, unknown>;
export interface DuplicadoConcorrente<T extends ProdutoConcorrenteBase> { produto: T; semelhante: boolean }

/** Sem acentos, minúsculas, sem espaços nas pontas (como o `norm` do Base44). */
// tipo-unknown: valor de campo livre, convertido para texto
export const normalizar = (s: unknown): string => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

/**
 * Ordem do Base44: 1) EAN igual; 2) nome + marca + embalagem iguais; 3) nome semelhante (um contém o outro).
 * Só `semelhante` pode ser ignorado no Base44 (forcar_novo ignora tudo); aqui também.
 */
export function acharDuplicado<T extends ProdutoConcorrenteBase>(candidatos: readonly T[], novo: ProdutoConcorrenteBase): DuplicadoConcorrente<T> | null {
  const ean = String(novo.ean ?? '').trim();
  if (ean) {
    const porEan = candidatos.find((p) => String(p.ean ?? '').trim() === ean);
    if (porEan) return { produto: porEan, semelhante: false };
  }
  const nome = normalizar(novo.nome);
  const exato = candidatos.find((p) => normalizar(p.nome) === nome && normalizar(p.marca) === normalizar(novo.marca) && normalizar(p.embalagem) === normalizar(novo.embalagem));
  if (exato) return { produto: exato, semelhante: false };
  const parecido = candidatos.find((p) => {
    const a = normalizar(p.nome);
    return a !== '' && nome !== '' && (a.includes(nome) || nome.includes(a));
  });
  return parecido ? { produto: parecido, semelhante: true } : null;
}
