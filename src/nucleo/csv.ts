// CSV simples e robusto (RFC 4180): aspas, quebras de linha dentro de células,
// separador ";" ou "," detetado automaticamente, BOM do Excel.

export type Celula = string | number | boolean | null | undefined;

export function detetarSeparador(texto: string): string {
  const primeira = texto.split(/\r?\n/, 1)[0] ?? '';
  const pv = (primeira.match(/;/g) ?? []).length;
  const v = (primeira.match(/,/g) ?? []).length;
  const t = (primeira.match(/\t/g) ?? []).length;
  if (t > pv && t > v) return '\t';
  return pv >= v ? ';' : ',';
}

export function lerCsv(texto: string | null | undefined, separador?: string): string[][] {
  let s = String(texto ?? '');
  if (s.charCodeAt(0) === 0xfeff) s = s.slice(1);
  const sep = separador ?? detetarSeparador(s);
  const linhas: string[][] = [];
  let linha: string[] = [];
  let celula = '';
  let aspas = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (aspas) {
      if (ch === '"') {
        if (s[i + 1] === '"') { celula += '"'; i++; } else aspas = false;
      } else celula += ch;
    } else if (ch === '"' && celula === '') aspas = true;
    else if (ch === sep) { linha.push(celula); celula = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      linha.push(celula); celula = '';
      if (linha.some((x) => x.trim() !== '')) linhas.push(linha);
      linha = [];
    } else celula += ch;
  }
  linha.push(celula);
  if (linha.some((x) => x.trim() !== '')) linhas.push(linha);
  return linhas;
}

function escaparCelula(valor: Celula, sep: string): string {
  if (valor === null || valor === undefined) return '';
  let s = String(valor); // nosemgrep: regex_dos — regexes lineares sobre uma célula; sem retrocesso
  // Evita injeção de fórmulas ao abrir no Excel.
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s)) s = "'" + s;
  return /["\n\r]/.test(s) || s.includes(sep) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function escreverCsv(linhas: readonly (readonly Celula[])[], sep = ';'): string {
  return '﻿' + linhas.map((l) => l.map((c) => escaparCelula(c, sep)).join(sep)).join('\r\n') + '\r\n';
}
