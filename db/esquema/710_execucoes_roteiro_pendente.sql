-- Módulo CAMPO · T44f: evidência pendente declarada no passo do roteiro (foto na fila ou sem foto), como no Base44.
ALTER TABLE execucoes_roteiro_campo ADD COLUMN evidencia_pendente TEXT CHECK (evidencia_pendente IN ('FOTO_NA_FILA','SEM_FOTO_DECLARADA'));
