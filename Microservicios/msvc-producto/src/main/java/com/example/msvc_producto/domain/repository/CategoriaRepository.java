package com.example.msvc_producto.domain.repository;

import com.example.msvc_producto.domain.model.Categoria;
import com.example.msvc_producto.domain.model.EstadoCategoria;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.Optional;

public interface CategoriaRepository {
    Categoria save(Categoria categoria);
    Optional<Categoria> findById(Long id);
    List<Categoria> findAll();
    List<Categoria> findByEstado(EstadoCategoria estado);
    List<Categoria> findByEstadoOrderByFechaCreacionAsc(EstadoCategoria estado);
    List<Categoria> findByCreadaPorEmpresaIdOrderByFechaCreacionDesc(Long empresaId);
    long countByCreadaPorEmpresaIdAndEstado(Long empresaId, EstadoCategoria estado);
    List<Categoria> findDisponiblesParaEmpresa(Long empresaId);
    long countProductosByCategoriaId(Long categoriaId);
    int reasignarProductosDeCategoria(Long origenId, Long destinoId);
    Page<Categoria> findPaginado(String q, Pageable pageable);
    void deleteById(Long id);
}