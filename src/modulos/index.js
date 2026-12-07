// Módulos de negócio ativos. É o ÚNICO sítio onde se liga um módulo novo.
// Ordem = ordem no menu. Ver docs/ARQUITETURA.md → "Criar um módulo".

import { organizacao } from './organizacao/index.js';
import { pdv } from './pdv/index.js';
import { catalogo } from './catalogo/index.js';
import { campo } from './campo/index.js';
import { crm } from './crm/index.js';
import { kubuka } from './kubuka/index.js';
import { quero } from './quero/index.js';
import { acesso } from './acesso/index.js';

export const MODULOS = [organizacao, pdv, catalogo, campo, crm, quero, kubuka, acesso];
