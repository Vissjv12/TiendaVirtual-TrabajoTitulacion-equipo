package com.example.msvc_producto.application.service;

import com.example.msvc_producto.domain.exception.CategoriaConflictException;
import com.example.msvc_producto.domain.model.Categoria;
import com.example.msvc_producto.domain.model.EstadoCategoria;
import com.example.msvc_producto.domain.repository.CategoriaRepository;
import com.example.msvc_producto.domain.service.CategoriaService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.NoSuchElementException;
import java.util.Objects;

@Service
public class CategoriaServiceImpl implements CategoriaService {

    public static final int MAX_PENDIENTES_POR_EMPRESA = 5;

    private final CategoriaRepository categoriaRepository;

    @Autowired(required = false)
    private ProductoCatalogoInvalidacionService invalidacionService;

    public CategoriaServiceImpl(CategoriaRepository categoriaRepository) {
        this.categoriaRepository = categoriaRepository;
    }

    public CategoriaServiceImpl(CategoriaRepository categoriaRepository,
                                ProductoCatalogoInvalidacionService invalidacionService) {
        this.categoriaRepository = categoriaRepository;
        this.invalidacionService = invalidacionService;
    }

    /** Normaliza un nombre para compararlo ignorando espacios extras, tildes, mayúsculas y plural simple en 's'. */
    public static String normalizarNombreComparacion(String nombre) {
        if (nombre == null) {
            return "";
        }
        String colapsado = nombre.trim().replaceAll("\\s+", " ");
        if (colapsado.isEmpty()) {
            return "";
        }
        String sinTildes = Normalizer.normalize(colapsado, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "");
        String[] palabras = sinTildes.toLowerCase(Locale.ROOT).split(" ");
        for (int i = 0; i < palabras.length; i++) {
            String palabra = palabras[i];
            if (palabra.length() > 3 && palabra.endsWith("s")) {
                palabras[i] = palabra.substring(0, palabra.length() - 1);
            }
        }
        return String.join(" ", palabras);
    }

    private static String limpiarTexto(String texto) {
        return texto == null ? null : texto.trim().replaceAll("\\s+", " ");
    }

    private void validarSinDuplicado(String nombreVisible, Long excluirId) {
        String claveNueva = normalizarNombreComparacion(nombreVisible);
        if (claveNueva.isEmpty()) {
            throw new IllegalArgumentException("El nombre de la categoría es obligatorio");
        }
        for (Categoria existente : categoriaRepository.findAll()) {
            if (excluirId != null && Objects.equals(existente.getId(), excluirId)) {
                continue;
            }
            if (claveNueva.equals(normalizarNombreComparacion(existente.getNombre()))) {
                EstadoCategoria estadoExistente = existente.getEstado() != null
                        ? existente.getEstado()
                        : EstadoCategoria.APROBADA;
                String mensaje = switch (estadoExistente) {
                    case APROBADA -> "Ya existe una categoría aprobada equivalente: '" + existente.getNombre() + "'.";
                    case PENDIENTE -> "Ya existe una solicitud pendiente equivalente: '" + existente.getNombre() + "'.";
                    case RECHAZADA -> "La categoría '" + existente.getNombre() + "' fue rechazada previamente"
                            + (existente.getMotivoRechazo() != null && !existente.getMotivoRechazo().isBlank()
                            ? " (" + existente.getMotivoRechazo() + ")"
                            : "") + ".";
                };
                throw new CategoriaConflictException(mensaje);
            }
        }
    }

    @Override
    @Transactional
    public Categoria crearCategoria(Categoria categoria) {
        String nombreLimpio = limpiarTexto(categoria.getNombre());
        validarSinDuplicado(nombreLimpio, null);

        LocalDateTime ahora = LocalDateTime.now();
        categoria.setNombre(nombreLimpio);
        categoria.setDescripcion(limpiarTexto(categoria.getDescripcion()));
        categoria.setActivo(categoria.getActivo() != null ? categoria.getActivo() : true);
        categoria.setEstado(EstadoCategoria.APROBADA);
        categoria.setCreadaPorEmpresaId(null);
        categoria.setMotivoRechazo(null);
        categoria.setFechaCreacion(ahora);
        categoria.setFechaActualizacion(ahora);

        Categoria categoriaGuardada = categoriaRepository.save(categoria);
        invalidarCatalogoDespuesDeCommit();
        return categoriaGuardada;
    }

    @Override
    @Transactional
    public Categoria solicitarCategoria(Categoria categoria, Long empresaId) {
        if (empresaId == null) {
            throw new AccessDeniedException("No se encontró una empresa asociada en la sesión");
        }
        long pendientesActuales = categoriaRepository
                .countByCreadaPorEmpresaIdAndEstado(empresaId, EstadoCategoria.PENDIENTE);
        if (pendientesActuales >= MAX_PENDIENTES_POR_EMPRESA) {
            throw new CategoriaConflictException(
                    "Has alcanzado el límite máximo de " + MAX_PENDIENTES_POR_EMPRESA
                            + " solicitudes de categorías pendientes.");
        }

        String nombreLimpio = limpiarTexto(categoria.getNombre());
        validarSinDuplicado(nombreLimpio, null);

        LocalDateTime ahora = LocalDateTime.now();
        categoria.setNombre(nombreLimpio);
        categoria.setDescripcion(limpiarTexto(categoria.getDescripcion()));
        categoria.setActivo(true);
        categoria.setEstado(EstadoCategoria.PENDIENTE);
        categoria.setCreadaPorEmpresaId(empresaId);
        categoria.setMotivoRechazo(null);
        categoria.setFechaCreacion(ahora);
        categoria.setFechaActualizacion(ahora);

        return categoriaRepository.save(categoria);
    }

    @Override
    @Transactional
    public Categoria actualizarCategoria(Long id, Categoria categoria) {
        Categoria categoriaExistente = obtenerCategoriaPorId(id);
        String nombreLimpio = limpiarTexto(categoria.getNombre());
        validarSinDuplicado(nombreLimpio, id);

        categoriaExistente.setNombre(nombreLimpio);
        categoriaExistente.setDescripcion(limpiarTexto(categoria.getDescripcion()));
        if (categoria.getActivo() != null) {
            categoriaExistente.setActivo(categoria.getActivo());
        }
        categoriaExistente.setFechaActualizacion(LocalDateTime.now());

        Categoria categoriaActualizada = categoriaRepository.save(categoriaExistente);
        invalidarCatalogoDespuesDeCommit();
        return categoriaActualizada;
    }

    @Override
    @Transactional
    public Categoria aprobarCategoria(Long id) {
        Categoria categoria = obtenerCategoriaPorId(id);
        if (categoria.getEstado() == EstadoCategoria.APROBADA) {
            throw new CategoriaConflictException("La categoría ya se encuentra aprobada.");
        }
        categoria.setEstado(EstadoCategoria.APROBADA);
        categoria.setActivo(true);
        categoria.setMotivoRechazo(null);
        categoria.setFechaActualizacion(LocalDateTime.now());

        Categoria categoriaAprobada = categoriaRepository.save(categoria);
        invalidarCatalogoDespuesDeCommit();
        return categoriaAprobada;
    }

    @Override
    @Transactional
    public Categoria rechazarCategoria(Long id, String motivo) {
        Categoria categoria = obtenerCategoriaPorId(id);
        if (categoria.getEstado() == EstadoCategoria.RECHAZADA) {
            throw new CategoriaConflictException("La categoría ya se encuentra rechazada.");
        }

        long productosVinculados = categoriaRepository.countProductosByCategoriaId(id);
        if (productosVinculados > 0) {
            Categoria categoriaOtros = categoriaRepository.findByEstado(EstadoCategoria.APROBADA).stream()
                    .filter(c -> !Objects.equals(c.getId(), id))
                    .filter(c -> Boolean.TRUE.equals(c.getActivo()))
                    .filter(c -> "otro".equals(normalizarNombreComparacion(c.getNombre())))
                    .findFirst()
                    .orElseThrow(() -> new CategoriaConflictException(
                            "No se puede rechazar la categoría porque tiene " + productosVinculados
                                    + " producto(s) vinculado(s) y no existe la categoría por defecto 'Otros' para reasignarlos."));
            categoriaRepository.reasignarProductosDeCategoria(id, categoriaOtros.getId());
        }

        String motivoLimpio = limpiarTexto(motivo);
        categoria.setEstado(EstadoCategoria.RECHAZADA);
        categoria.setActivo(false);
        categoria.setMotivoRechazo(motivoLimpio != null && !motivoLimpio.isEmpty() ? motivoLimpio : null);
        categoria.setFechaActualizacion(LocalDateTime.now());

        Categoria categoriaRechazada = categoriaRepository.save(categoria);
        invalidarCatalogoDespuesDeCommit();
        return categoriaRechazada;
    }

    @Override
    @Transactional(readOnly = true)
    public Categoria obtenerCategoriaPorId(Long id) {
        return categoriaRepository.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Categoría no encontrada con ID: " + id));
    }

    @Override
    @Transactional(readOnly = true)
    public Categoria obtenerCategoriaAprobadaPorId(Long id) {
        Categoria categoria = obtenerCategoriaPorId(id);
        EstadoCategoria estado = categoria.getEstado() != null ? categoria.getEstado() : EstadoCategoria.APROBADA;
        if (estado != EstadoCategoria.APROBADA) {
            throw new NoSuchElementException("Categoría no encontrada con ID: " + id);
        }
        return categoria;
    }

    @Override
    @Transactional(readOnly = true)
    public List<Categoria> listarCategorias() {
        return categoriaRepository.findByEstado(EstadoCategoria.APROBADA);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Categoria> listarCategoriasPendientes() {
        return categoriaRepository.findByEstadoOrderByFechaCreacionAsc(EstadoCategoria.PENDIENTE);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Categoria> listarMisSolicitudes(Long empresaId) {
        if (empresaId == null) {
            throw new AccessDeniedException("No se encontró una empresa asociada en la sesión");
        }
        return categoriaRepository.findByCreadaPorEmpresaIdOrderByFechaCreacionDesc(empresaId);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Categoria> listarCategoriasDisponibles(Long empresaId, boolean esAdmin) {
        if (esAdmin) {
            return listarCategorias();
        }
        if (empresaId == null) {
            throw new AccessDeniedException("No se encontró una empresa asociada en la sesión");
        }
        return categoriaRepository.findDisponiblesParaEmpresa(empresaId);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<Categoria> listarCategoriasPaginado(String q, Pageable pageable) {
        return categoriaRepository.findPaginado(q == null ? "" : q.trim(), pageable);
    }

    @Override
    @Transactional
    public void eliminarCategoria(Long id) {
        Categoria categoria = obtenerCategoriaPorId(id);
        categoria.setActivo(false);
        categoria.setFechaActualizacion(LocalDateTime.now());
        categoriaRepository.save(categoria);
        invalidarCatalogoDespuesDeCommit();
    }

    private void invalidarCatalogoDespuesDeCommit() {
        if (invalidacionService != null) {
            invalidacionService.invalidarDespuesDeCommit();
        }
    }
}
