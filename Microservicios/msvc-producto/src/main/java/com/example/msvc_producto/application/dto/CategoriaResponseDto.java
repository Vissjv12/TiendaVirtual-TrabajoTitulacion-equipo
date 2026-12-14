package com.example.msvc_producto.application.dto;

import java.time.LocalDateTime;

public class CategoriaResponseDto {
    private Long id;
    private String nombre;
    private String descripcion;
    private Boolean activo;
    private String estado;
    private Long creadaPorEmpresaId;
    private String creadaPorEmpresaNombre;
    private String motivoRechazo;
    private LocalDateTime fechaCreacion;
    private LocalDateTime fechaActualizacion;

    // Constructor vacío
    public CategoriaResponseDto() {
    }

    // Getters y setters
    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getNombre() {
        return nombre;
    }

    public void setNombre(String nombre) {
        this.nombre = nombre;
    }

    public String getDescripcion() {
        return descripcion;
    }

    public void setDescripcion(String descripcion) {
        this.descripcion = descripcion;
    }

    public Boolean getActivo() {
        return activo;
    }

    public void setActivo(Boolean activo) {
        this.activo = activo;
    }

    public LocalDateTime getFechaCreacion() {
        return fechaCreacion;
    }

    public void setFechaCreacion(LocalDateTime fechaCreacion) {
        this.fechaCreacion = fechaCreacion;
    }

    public LocalDateTime getFechaActualizacion() {
        return fechaActualizacion;
    }

    public void setFechaActualizacion(LocalDateTime fechaActualizacion) {
        this.fechaActualizacion = fechaActualizacion;
    }

    public String getEstado() {
        return estado;
    }

    public void setEstado(String estado) {
        this.estado = estado;
    }

    public Long getCreadaPorEmpresaId() {
        return creadaPorEmpresaId;
    }

    public void setCreadaPorEmpresaId(Long creadaPorEmpresaId) {
        this.creadaPorEmpresaId = creadaPorEmpresaId;
    }

    public String getCreadaPorEmpresaNombre() {
        return creadaPorEmpresaNombre;
    }

    public void setCreadaPorEmpresaNombre(String creadaPorEmpresaNombre) {
        this.creadaPorEmpresaNombre = creadaPorEmpresaNombre;
    }

    public String getMotivoRechazo() {
        return motivoRechazo;
    }

    public void setMotivoRechazo(String motivoRechazo) {
        this.motivoRechazo = motivoRechazo;
    }
}