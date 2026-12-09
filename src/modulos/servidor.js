// Parte de servidor dos módulos (só corre no Node). Cada entrada recebe os serviços do
// núcleo e devolve { nome, servicos, autenticacao?, aoIniciar? }.

import { criarServidorAcesso } from './acesso/servidor/index.ts';
import { criarServidorCampo } from './campo/servidor/index.js';
import { criarServidorCrm } from './crm/servidor/index.js';
import { criarServidorKubuka } from './kubuka/servidor/index.js';
import { criarServidorOrganizacao } from './organizacao/servidor/index.ts';
import { criarServidorQuero } from './quero/servidor/index.js';

export const MODULOS_SERVIDOR = [criarServidorAcesso, criarServidorCampo, criarServidorCrm, criarServidorKubuka, criarServidorOrganizacao, criarServidorQuero];
