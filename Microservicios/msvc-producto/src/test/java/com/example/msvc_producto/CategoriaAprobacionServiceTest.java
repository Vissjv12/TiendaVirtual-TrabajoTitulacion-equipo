package com.example.msvc_producto;

import com.example.msvc_producto.application.service.CategoriaServiceImpl;
import com.example.msvc_producto.application.service.ProductoCatalogoInvalidacionService;
import com.example.msvc_producto.domain.exception.CategoriaConflictException;
import com.example.msvc_producto.domain.model.Categoria;
import com.example.msvc_producto.domain.model.EstadoCategoria;
import com.example.msvc_producto.domain.repository.CategoriaRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CategoriaAprobacionServiceTest {

    @Mock
    private CategoriaRepository categoriaRepository;

    @Mock
    private ProductoCatalogoInvalidacionService invalidacionService;

    private CategoriaServiceImpl categoriaService;

    @BeforeEach
    void setUp() {
        categoriaService = new CategoriaServiceImpl(categoriaRepository, invalidacionService);
    }

    @Test
    void administradorCreaCategoriaAprobadaEInvalidaCache() {
        Categoria input = new Categoria();
        input.setNombre("  Lácteos Frescos  ");
        input.setDescripcion("Productos lácteos");
        when(categoriaRepository.findAll()).thenReturn(List.of());
        when(categoriaRepository.save(any())).thenAnswer(inv -> {
            Categoria c = inv.getArgument(0);
            c.setId(10L);
            return c;
        });

        Categoria creada = categoriaService.crearCategoria(input);

        assertEquals(EstadoCategoria.APROBADA, creada.getEstado());
        assertEquals("Lácteos Frescos", creada.getNombre());
        assertNull(creada.getCreadaPorEmpresaId());
        assertTrue(creada.getActivo());
        verify(invalidacionService).invalidarDespuesDeCommit();
    }

    @Test
    void emprendedorSolicitaCategoriaEnEstadoPendienteSinInvalidarCachePublica() {
        Categoria input = new Categoria();
        input.setNombre("Miel Orgánica");
        input.setDescripcion("Miel de abeja de altura");
        when(categoriaRepository.countByCreadaPorEmpresaIdAndEstado(2L, EstadoCategoria.PENDIENTE)).thenReturn(1L);
        when(categoriaRepository.findAll()).thenReturn(List.of());
        when(categoriaRepository.save(any())).thenAnswer(inv -> {
            Categoria c = inv.getArgument(0);
            c.setId(21L);
            return c;
        });

        Categoria solicitada = categoriaService.solicitarCategoria(input, 2L);

        assertEquals(EstadoCategoria.PENDIENTE, solicitada.getEstado());
        assertEquals(2L, solicitada.getCreadaPorEmpresaId());
        assertNull(solicitada.getMotivoRechazo());
        verifyNoInteractions(invalidacionService);
    }

    @Test
    void rechazaSolicitudSiFaltaEmpresaEnJwt() {
        Categoria input = new Categoria();
        input.setNombre("Artesanías");

        assertThrows(AccessDeniedException.class, () -> categoriaService.solicitarCategoria(input, null));
        verifyNoInteractions(categoriaRepository);
    }

    @Test
    void normalizacionEvitaDuplicadosPorTildesMayusculasYPlural() {
        Categoria existente = new Categoria();
        existente.setId(3L);
        existente.setNombre("Artesanía");
        existente.setEstado(EstadoCategoria.APROBADA);

        when(categoriaRepository.countByCreadaPorEmpresaIdAndEstado(2L, EstadoCategoria.PENDIENTE)).thenReturn(0L);
        when(categoriaRepository.findAll()).thenReturn(List.of(existente));

        Categoria duplicada = new Categoria();
        duplicada.setNombre("  artesanias ");

        CategoriaConflictException ex = assertThrows(
                CategoriaConflictException.class,
                () -> categoriaService.solicitarCategoria(duplicada, 2L));
        assertTrue(ex.getMessage().contains("Artesanía"));
        verify(categoriaRepository, never()).save(any());
    }

    @Test
    void rechazaSolicitudAlAlcanzarLimiteDeCincoPendientes() {
        Categoria input = new Categoria();
        input.setNombre("Nueva Categoria");
        when(categoriaRepository.countByCreadaPorEmpresaIdAndEstado(2L, EstadoCategoria.PENDIENTE)).thenReturn(5L);

        assertThrows(CategoriaConflictException.class, () -> categoriaService.solicitarCategoria(input, 2L));
        verify(categoriaRepository, never()).save(any());
    }

    @Test
    void listadoPublicoYDetallePublicoFiltranSoloAprobadas() {
        Categoria aprobada = new Categoria();
        aprobada.setId(1L);
        aprobada.setNombre("Lácteos");
        aprobada.setEstado(EstadoCategoria.APROBADA);

        Categoria pendiente = new Categoria();
        pendiente.setId(9L);
        pendiente.setNombre("Pendiente");
        pendiente.setEstado(EstadoCategoria.PENDIENTE);

        when(categoriaRepository.findByEstado(EstadoCategoria.APROBADA)).thenReturn(List.of(aprobada));
        when(categoriaRepository.findById(9L)).thenReturn(Optional.of(pendiente));

        List<Categoria> publicas = categoriaService.listarCategorias();
        assertEquals(1, publicas.size());
        assertEquals(1L, publicas.get(0).getId());
        assertThrows(NoSuchElementException.class, () -> categoriaService.obtenerCategoriaAprobadaPorId(9L));
    }

    @Test
    void aprobarCategoriaCambiaEstadoEInvalidaCacheValkey() {
        Categoria pendiente = new Categoria();
        pendiente.setId(12L);
        pendiente.setNombre("Dulces");
        pendiente.setEstado(EstadoCategoria.PENDIENTE);
        pendiente.setActivo(true);
        pendiente.setMotivoRechazo("previo");

        when(categoriaRepository.findById(12L)).thenReturn(Optional.of(pendiente));
        when(categoriaRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        Categoria aprobada = categoriaService.aprobarCategoria(12L);

        assertEquals(EstadoCategoria.APROBADA, aprobada.getEstado());
        assertTrue(aprobada.getActivo());
        assertNull(aprobada.getMotivoRechazo());
        verify(invalidacionService).invalidarDespuesDeCommit();
    }

    @Test
    void rechazarCategoriaConProductosReasignaAOtrosEInvalidaCache() {
        Categoria pendiente = new Categoria();
        pendiente.setId(14L);
        pendiente.setNombre("Temporada");
        pendiente.setEstado(EstadoCategoria.PENDIENTE);
        pendiente.setActivo(true);

        Categoria otros = new Categoria();
        otros.setId(99L);
        otros.setNombre("Otros");
        otros.setEstado(EstadoCategoria.APROBADA);
        otros.setActivo(true);

        when(categoriaRepository.findById(14L)).thenReturn(Optional.of(pendiente));
        when(categoriaRepository.countProductosByCategoriaId(14L)).thenReturn(2L);
        when(categoriaRepository.findByEstado(EstadoCategoria.APROBADA)).thenReturn(List.of(otros));
        when(categoriaRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        Categoria rechazada = categoriaService.rechazarCategoria(14L, "Repetida");

        assertEquals(EstadoCategoria.RECHAZADA, rechazada.getEstado());
        assertFalse(rechazada.getActivo());
        assertEquals("Repetida", rechazada.getMotivoRechazo());
        verify(categoriaRepository).reasignarProductosDeCategoria(14L, 99L);
        verify(invalidacionService).invalidarDespuesDeCommit();
    }

    @Test
    void rechazarCategoriaConProductosSinOtrosLanzaConflicto() {
        Categoria pendiente = new Categoria();
        pendiente.setId(15L);
        pendiente.setNombre("Sin Otros");
        pendiente.setEstado(EstadoCategoria.PENDIENTE);

        when(categoriaRepository.findById(15L)).thenReturn(Optional.of(pendiente));
        when(categoriaRepository.countProductosByCategoriaId(15L)).thenReturn(1L);
        when(categoriaRepository.findByEstado(EstadoCategoria.APROBADA)).thenReturn(List.of());

        assertThrows(CategoriaConflictException.class,
                () -> categoriaService.rechazarCategoria(15L, "No aplica"));
        verify(categoriaRepository, never()).save(any());
        verifyNoInteractions(invalidacionService);
    }
}
