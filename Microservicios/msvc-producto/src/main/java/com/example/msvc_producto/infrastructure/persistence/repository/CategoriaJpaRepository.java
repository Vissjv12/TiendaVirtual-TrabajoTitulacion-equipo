package com.example.msvc_producto.infrastructure.persistence.repository;

import com.example.msvc_producto.domain.model.EstadoCategoria;
import com.example.msvc_producto.infrastructure.persistence.entity.CategoriaEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface CategoriaJpaRepository extends JpaRepository<CategoriaEntity, Long> {

    @Query("SELECT c FROM CategoriaEntity c " +
           "WHERE c.estado = com.example.msvc_producto.domain.model.EstadoCategoria.APROBADA " +
           "AND (:q = '' OR LOWER(c.nombre) LIKE LOWER(CONCAT('%', :q, '%')) " +
           "     OR LOWER(COALESCE(c.descripcion, '')) LIKE LOWER(CONCAT('%', :q, '%')))")
    Page<CategoriaEntity> findPaginado(@Param("q") String q, Pageable pageable);

    List<CategoriaEntity> findByEstado(EstadoCategoria estado);

    List<CategoriaEntity> findByEstadoOrderByFechaCreacionAsc(EstadoCategoria estado);

    List<CategoriaEntity> findByCreadaPorEmpresaIdOrderByFechaCreacionDesc(Long creadaPorEmpresaId);

    long countByCreadaPorEmpresaIdAndEstado(Long creadaPorEmpresaId, EstadoCategoria estado);

    @Query("SELECT c FROM CategoriaEntity c " +
           "WHERE c.estado = com.example.msvc_producto.domain.model.EstadoCategoria.APROBADA " +
           "OR (c.estado = com.example.msvc_producto.domain.model.EstadoCategoria.PENDIENTE " +
           "    AND c.creadaPorEmpresaId = :empresaId) " +
           "ORDER BY c.nombre ASC")
    List<CategoriaEntity> findDisponiblesParaEmpresa(@Param("empresaId") Long empresaId);

    @Query("SELECT COUNT(p) FROM ProductoEntity p WHERE p.categoria.id = :categoriaId")
    long countProductosByCategoriaId(@Param("categoriaId") Long categoriaId);

    @Modifying
    @Query("UPDATE ProductoEntity p SET p.categoria.id = :destinoId WHERE p.categoria.id = :origenId")
    int reasignarProductosDeCategoria(@Param("origenId") Long origenId, @Param("destinoId") Long destinoId);
}