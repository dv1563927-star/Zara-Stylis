-- Alternativa local sin extensiones nativas. Las consultas usan la misma
-- representación JSON y la misma distancia coseno que con pgvector.
DO 'BEGIN
    CREATE DOMAIN vector AS jsonb CHECK (jsonb_array_length(VALUE) = 768);
EXCEPTION WHEN duplicate_object THEN NULL;
END';

CREATE OR REPLACE FUNCTION distancia_coseno(a vector, b vector)
RETURNS double precision LANGUAGE SQL IMMUTABLE STRICT AS '
    SELECT 1 - COALESCE(sum(x*y) / NULLIF(sqrt(sum(x*x)*sum(y*y)), 0), 0)
    FROM (
        SELECT u::double precision AS x, v::double precision AS y
        FROM ROWS FROM (jsonb_array_elements_text(a), jsonb_array_elements_text(b)) AS pares(u,v)
    ) AS componentes
';

DO 'BEGIN
    IF to_regoperator(''<=>(vector,vector)'') IS NULL THEN
        CREATE OPERATOR <=> (LEFTARG = vector, RIGHTARG = vector, FUNCTION = distancia_coseno);
    END IF;
END';

-- Embeddings actuales del recomendador. Se conserva la clave para mantener
-- la relación con inventario mientras se migra el catálogo al nuevo modelo.
CREATE TABLE IF NOT EXISTS embedding (
    id INTEGER NOT NULL REFERENCES inventario(id) ON DELETE CASCADE,
    modelo VARCHAR(80) NOT NULL,
    descripcion VARCHAR(600) NOT NULL,
    vector vector NOT NULL,
    PRIMARY KEY (id, modelo)
);

-- Embeddings semánticos para el nuevo catálogo. Un vector por variación de color.
CREATE TABLE IF NOT EXISTS product_embeddings (
    colorway_id BIGINT NOT NULL REFERENCES product_colorways(id) ON DELETE CASCADE,
    model VARCHAR(80) NOT NULL,
    content_hash CHAR(64) NOT NULL,
    description TEXT NOT NULL,
    embedding vector NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (colorway_id, model)
);
