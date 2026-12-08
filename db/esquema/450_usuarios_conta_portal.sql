-- ACESSO · conta do portal do cliente (T58c): o utilizador com papel cliente vê a conta contratante ligada aqui.
ALTER TABLE usuarios ADD COLUMN conta_contratante_id TEXT REFERENCES contas_contratantes (id);
