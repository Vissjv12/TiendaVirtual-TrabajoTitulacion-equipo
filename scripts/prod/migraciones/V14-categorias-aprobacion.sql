-- V14: Flujo de solicitud y aprobación de categorías (REQ-08 / REQ-09).
-- Base: productos. Ejecutar después de respaldar la base y antes de reiniciar msvc-producto
-- (Hibernate usa ddl-auto=validate).

USE productos;

ALTER TABLE categorias
    ADD COLUMN estado VARCHAR(20) NOT NULL DEFAULT 'APROBADA',
    ADD COLUMN creada_por_empresa_id BIGINT NULL,
    ADD COLUMN motivo_rechazo VARCHAR(255) NULL,
    ADD CONSTRAINT chk_categorias_estado
        CHECK (estado IN ('PENDIENTE', 'APROBADA', 'RECHAZADA')),
    ADD INDEX idx_categorias_estado (estado),
    ADD INDEX idx_categorias_empresa_estado (creada_por_empresa_id, estado);

-- Verificación posterior a la migración
SHOW CREATE TABLE categorias;
SELECT id, nombre, activo, estado, creada_por_empresa_id, motivo_rechazo
FROM categorias
ORDER BY id ASC;
