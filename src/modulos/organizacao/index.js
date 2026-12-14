import { definirModulo } from '../../nucleo/definir.ts';
import { ACOES_CRUD, SO_LEITURA } from '../../nucleo/opcoes.ts';
import { empresas } from './recursos/empresas.js';
import { equipes } from './recursos/equipes.js';
import { colaboradores } from './recursos/colaboradores.js';
import { cobrancasPendencias } from './recursos/cobrancas-pendencias.ts';
import { metasMensais } from './recursos/metas-mensais.ts';
import { contratos, contratoItens } from './recursos/contratos.ts';
import { treinamentos, respostasQuiz, certificadosCurso } from './recursos/formacao.ts';
import { amizadesRedeSocial } from './recursos/amizades.ts';
import { postsRedeSocial, storiesRedeSocial, comentariosRedeSocial } from './recursos/rede-social.ts';
import { carteirasCliente, transacoesCarteira } from './recursos/carteira.ts';
import { pedidosPanico } from './recursos/panico.ts';
import { pedidosSuporte, dificuldadesUsuario } from './recursos/suporte.ts';
import { planosIncentivo, premiosIncentivo } from './recursos/incentivo.ts';
import { fichasCadastro } from './recursos/fichas-cadastro.ts';
import { processosRecrutamento, candidatos } from './recursos/recrutamento.ts';
import { promotoras, linksPromotora } from './recursos/promotoras.ts';
import { avaliacoesSupervisor, avaliacoesSemanais } from './recursos/avaliacoes.ts';
import { atasMelhorias, ataPerguntas, ataAssinaturas } from './recursos/atas-melhorias.ts';
import { cadastrosEquipa } from './recursos/cadastros-equipa.ts';
import { fichasFuncao } from './recursos/fichas-funcao.ts';
import { campanhasGamificacao, participacoesCampanha, votosCampanha } from './recursos/campanhas.ts';

/** Organização: quem é o cliente e quem trabalha para ele. */
export const organizacao = definirModulo({
  nome: 'organizacao',
  rotulo: 'Organização',
  icone: 'predio',
  descricao: 'Empresas, equipas, cargos e estrutura da organização.',
  cor: 'azul',
  recursos: [pedidosPanico, empresas, equipes, colaboradores, cobrancasPendencias, metasMensais, contratos, contratoItens, atasMelhorias, ataPerguntas, ataAssinaturas, fichasCadastro, treinamentos, respostasQuiz, certificadosCurso, pedidosSuporte, dificuldadesUsuario, planosIncentivo, premiosIncentivo, processosRecrutamento, candidatos, promotoras, linksPromotora, avaliacoesSupervisor, avaliacoesSemanais, campanhasGamificacao, participacoesCampanha, votosCampanha, cadastrosEquipa, fichasFuncao, postsRedeSocial, storiesRedeSocial, comentariosRedeSocial, amizadesRedeSocial, carteirasCliente, transacoesCarteira],
  permissoes: {
    gestor: { amizades_rede_social: ['ler', 'criar', 'editar', 'ver_todos'], pedidos_panico: ['ler', 'criar', 'editar'], stories_rede_social: ['ler', 'criar', 'editar', 'arquivar'], comentarios_rede_social: ['ler', 'criar', 'arquivar'], posts_rede_social: ['ler', 'criar', 'editar', 'arquivar'], fichas_funcao: ACOES_CRUD, empresas: ['ler', 'editar'], equipes: ACOES_CRUD, colaboradores: ACOES_CRUD, cobrancas_pendencias: ACOES_CRUD, metas_mensais: ACOES_CRUD, atas_melhorias: SO_LEITURA, ata_assinaturas: ACOES_CRUD, fichas_cadastro: ACOES_CRUD, treinamentos: SO_LEITURA, respostas_quiz: ['ler', 'editar'], certificados_curso: ['ler', 'editar'], pedidos_suporte: ['ler', 'criar', 'editar', 'arquivar'], dificuldades_usuario: ['ler', 'criar', 'editar', 'arquivar'], planos_incentivo: ['ler', 'criar', 'editar'], premios_incentivo: ['ler', 'criar', 'editar', 'ver_todos'], processos_recrutamento: ['ler', 'criar', 'editar'], candidatos: ['ler', 'criar', 'editar'], promotoras: ['ler', 'criar', 'editar'], links_promotora: ['ler', 'criar', 'editar'], avaliacoes_supervisor: ['ler', 'criar', 'editar', 'ver_todos'], avaliacoes_semanais: ['ler', 'criar', 'ver_todos'], campanhas_gamificacao: ['ler', 'criar', 'editar'], participacoes_campanha: ['ler', 'criar', 'editar'], votos_campanha: ['ler', 'criar', 'ver_todos'] },
    supervisor: { amizades_rede_social: ['ler', 'criar', 'editar'], pedidos_panico: ['ler', 'criar'], stories_rede_social: ['ler', 'criar', 'editar'], comentarios_rede_social: ['ler', 'criar'], posts_rede_social: ['ler', 'criar', 'editar'], fichas_funcao: SO_LEITURA, empresas: SO_LEITURA, equipes: SO_LEITURA, colaboradores: ['ler', 'editar'], cobrancas_pendencias: ['ler', 'criar', 'editar'], atas_melhorias: SO_LEITURA, ata_assinaturas: ['ler', 'criar', 'editar'], fichas_cadastro: ['ler', 'criar', 'editar'], treinamentos: SO_LEITURA, respostas_quiz: ['ler', 'criar', 'editar'], certificados_curso: ['ler', 'editar'], pedidos_suporte: ['ler', 'criar'], dificuldades_usuario: ['ler', 'criar'], planos_incentivo: SO_LEITURA, premios_incentivo: SO_LEITURA, avaliacoes_supervisor: ['ler'], avaliacoes_semanais: ['ler', 'criar'], campanhas_gamificacao: SO_LEITURA, participacoes_campanha: SO_LEITURA, votos_campanha: ['ler', 'criar'] },
    promotor: { amizades_rede_social: ['ler', 'criar', 'editar'], pedidos_panico: ['ler', 'criar'], stories_rede_social: ['ler', 'criar', 'editar'], comentarios_rede_social: ['ler', 'criar'], posts_rede_social: ['ler', 'criar', 'editar'], fichas_funcao: SO_LEITURA, empresas: SO_LEITURA, equipes: SO_LEITURA, cobrancas_pendencias: ['ler', 'editar'], atas_melhorias: SO_LEITURA, ata_assinaturas: ['ler', 'criar', 'editar'], fichas_cadastro: ['ler', 'criar', 'editar'], treinamentos: SO_LEITURA, respostas_quiz: ['ler', 'criar'], certificados_curso: SO_LEITURA, pedidos_suporte: ['ler', 'criar'], dificuldades_usuario: ['ler', 'criar'], planos_incentivo: SO_LEITURA, premios_incentivo: SO_LEITURA, campanhas_gamificacao: SO_LEITURA, participacoes_campanha: SO_LEITURA, votos_campanha: ['ler', 'criar'] },
    cliente: { amizades_rede_social: ['ler', 'criar', 'editar'], pedidos_panico: ['ler', 'criar'], stories_rede_social: ['ler', 'criar', 'editar'], comentarios_rede_social: ['ler', 'criar'], posts_rede_social: ['ler', 'criar', 'editar'], empresas: SO_LEITURA, equipes: SO_LEITURA, colaboradores: SO_LEITURA, pedidos_suporte: ['ler', 'criar'], dificuldades_usuario: ['ler', 'criar'], planos_incentivo: SO_LEITURA, premios_incentivo: ['ler', 'ver_todos'], avaliacoes_supervisor: ['ler', 'ver_todos'], avaliacoes_semanais: ['ler', 'criar', 'ver_todos'] },
  },
});
