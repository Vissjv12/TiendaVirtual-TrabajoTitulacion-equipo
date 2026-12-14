package com.example.msvc_producto.application.dto;

import jakarta.validation.constraints.Size;

public class CategoriaRechazoRequestDto {

    @Size(max = 255, message = "El motivo de rechazo no puede exceder 255 caracteres")
    private String motivo;

    public CategoriaRechazoRequestDto() {
    }

    public CategoriaRechazoRequestDto(String motivo) {
        this.motivo = motivo;
    }

    public String getMotivo() {
        return motivo;
    }

    public void setMotivo(String motivo) {
        this.motivo = motivo;
    }
}
