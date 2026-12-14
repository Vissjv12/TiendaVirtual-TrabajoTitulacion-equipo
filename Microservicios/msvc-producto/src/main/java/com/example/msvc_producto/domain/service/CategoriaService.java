package com.example.msvc_producto.domain.service;

import com.example.msvc_producto.domain.model.Categoria;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface CategoriaService {
    Categoria crearCategoria(Categoria categoria);
    Categoria solicitarCategoria(Categoria categoria, Long empresaId);
    Categoria actualizarCategoria(Long id, Categoria categoria);
    Categoria aprobarCategoria(Long id);
    Categoria rechazarCategoria(Long id, String motivo);
    Categoria obtenerCategoriaPorId(Long id);
    Categoria obtenerCategoriaAprobadaPorId(Long id);
    List<Categoria> listarCategorias();
    List<Categoria> listarCategoriasPendientes();
    List<Categoria> listarMisSolicitudes(Long empresaId);
    List<Categoria> listarCategoriasDisponibles(Long empresaId, boolean esAdmin);
    Page<Categoria> listarCategoriasPaginado(String q, Pageable pageable);
    void eliminarCategoria(Long id);
}