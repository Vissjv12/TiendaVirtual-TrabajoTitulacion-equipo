package com.example.msvc_producto.domain.exception;

/**
 * Excepción de conflicto de negocio (HTTP 409) para operaciones sobre categorías.
 */
public class CategoriaConflictException extends RuntimeException {
    public CategoriaConflictException(String message) {
        super(message);
    }
}
