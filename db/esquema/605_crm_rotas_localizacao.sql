-- CRM · T57i: localização opcional ao iniciar a rota (iniciada_lat/lng/precisao do rotaOlive `iniciar`).
ALTER TABLE crm_rotas ADD COLUMN iniciada_lat REAL;
ALTER TABLE crm_rotas ADD COLUMN iniciada_lng REAL;
ALTER TABLE crm_rotas ADD COLUMN iniciada_precisao REAL;
