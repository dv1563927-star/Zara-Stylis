CREATE EXTENSION IF NOT EXISTS vector;

-- Embeddings actuales del recomendador. Se conserva la clave para mantener
-- la relación con inventario mientras se migra el catálogo al nuevo modelo.
CREATE TABLE IF NOT EXISTS embedding (
    id INTEGER NOT NULL REFERENCES inventario(id) ON DELETE CASCADE,
    modelo VARCHAR(80) NOT NULL,
    descripcion VARCHAR(600) NOT NULL,
    vector vector(768) NOT NULL,
    PRIMARY KEY (id, modelo)
);

CREATE INDEX IF NOT EXISTS idx_embedding_vector_cosine
    ON embedding USING hnsw (vector vector_cosine_ops);

-- Embeddings semánticos para el nuevo catálogo. Un vector por variación de color.
CREATE TABLE IF NOT EXISTS product_embeddings (
    colorway_id BIGINT NOT NULL REFERENCES product_colorways(id) ON DELETE CASCADE,
    model VARCHAR(80) NOT NULL,
    content_hash CHAR(64) NOT NULL,
    description TEXT NOT NULL,
    embedding vector(768) NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (colorway_id, model)
);

CREATE INDEX IF NOT EXISTS idx_product_embeddings_cosine
    ON product_embeddings USING hnsw (embedding vector_cosine_ops);
