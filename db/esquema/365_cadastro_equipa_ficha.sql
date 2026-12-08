-- Módulo ORGANIZAÇÃO · ficha de função própria do cadastro de equipa (T53g): funcao_ficha_id do CadastroEquipa (vazio = ficha do próprio cargo).
ALTER TABLE cadastros_equipa ADD COLUMN funcao_ficha_id TEXT REFERENCES fichas_funcao (id);
