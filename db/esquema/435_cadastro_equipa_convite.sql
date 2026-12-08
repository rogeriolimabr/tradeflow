-- Módulo ORGANIZAÇÃO · datas do convite do cadastro de equipa (T53i): enviado, prazo interno (7 dias) e aceite; só o servidor as escreve.
ALTER TABLE cadastros_equipa ADD COLUMN convite_enviado_em TEXT;
ALTER TABLE cadastros_equipa ADD COLUMN convite_expira_em TEXT;
ALTER TABLE cadastros_equipa ADD COLUMN convite_aceite_em TEXT;
