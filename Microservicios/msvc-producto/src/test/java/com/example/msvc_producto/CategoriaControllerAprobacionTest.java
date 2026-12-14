package com.example.msvc_producto;

import com.example.msvc_producto.application.dto.CategoriaResponseDto;
import com.example.msvc_producto.application.mapper.CategoriaMapper;
import com.example.msvc_producto.application.service.CategoriaCatalogoQueryService;
import com.example.msvc_producto.application.service.ProductoAuthorizationService;
import com.example.msvc_producto.domain.exception.CategoriaConflictException;
import com.example.msvc_producto.domain.model.Categoria;
import com.example.msvc_producto.domain.model.Empresa;
import com.example.msvc_producto.domain.model.EstadoCategoria;
import com.example.msvc_producto.domain.repository.EmpresaRepository;
import com.example.msvc_producto.domain.service.CategoriaService;
import com.example.msvc_producto.infrastructure.config.SecurityConfig;
import com.example.msvc_producto.presentation.controller.CategoriaController;
import com.example.msvc_producto.presentation.controller.GlobalExceptionHandler;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = CategoriaController.class)
@Import({SecurityConfig.class, GlobalExceptionHandler.class})
class CategoriaControllerAprobacionTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CategoriaService categoriaService;

    @MockitoBean
    private CategoriaMapper categoriaMapper;

    @MockitoBean
    private CategoriaCatalogoQueryService categoriaCatalogoQueryService;

    @MockitoBean
    private ProductoAuthorizationService productoAuthorizationService;

    @MockitoBean
    private EmpresaRepository empresaRepository;

    @MockitoBean
    private JwtDecoder jwtDecoder;

    @Test
    void endpointsProtegidosRechazanSinToken() throws Exception {
        mockMvc.perform(get("/api/categorias/pendientes")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/categorias/mis-solicitudes")).andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/categorias/1/aprobar")).andExpect(status().isUnauthorized());
        mockMvc.perform(put("/api/categorias/1/rechazar")).andExpect(status().isUnauthorized());
    }

    @Test
    void emprendedorNoPuedeListarPendientesNiAprobarORechazar() throws Exception {
        mockMvc.perform(get("/api/categorias/pendientes")
                        .with(jwt().jwt(t -> t.claim("empresaId", 2L))
                                .authorities(new SimpleGrantedAuthority("ROLE_EMP"))))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/categorias/1/aprobar")
                        .with(jwt().jwt(t -> t.claim("empresaId", 2L))
                                .authorities(new SimpleGrantedAuthority("ROLE_EMP"))))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/categorias/1/rechazar")
                        .with(jwt().jwt(t -> t.claim("empresaId", 2L))
                                .authorities(new SimpleGrantedAuthority("ROLE_EMP")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"motivo\":\"Duplicada\"}"))
                .andExpect(status().isForbidden());

        verifyNoInteractions(categoriaService);
    }

    @Test
    void adminConsultaPendientesEnriquecidosYApruebaYRechaza() throws Exception {
        Categoria pendiente = new Categoria();
        pendiente.setId(7L);
        pendiente.setNombre("Miel");
        pendiente.setEstado(EstadoCategoria.PENDIENTE);
        pendiente.setCreadaPorEmpresaId(2L);

        CategoriaResponseDto dtoPendiente = new CategoriaResponseDto();
        dtoPendiente.setId(7L);
        dtoPendiente.setNombre("Miel");
        dtoPendiente.setEstado("PENDIENTE");
        dtoPendiente.setCreadaPorEmpresaId(2L);

        Empresa empresa = new Empresa();
        empresa.setId(2L);
        empresa.setNombre("Sigcholac");

        when(categoriaService.listarCategoriasPendientes()).thenReturn(List.of(pendiente));
        when(empresaRepository.findAll()).thenReturn(List.of(empresa));
        when(categoriaMapper.toDto(pendiente)).thenReturn(dtoPendiente);

        mockMvc.perform(get("/api/categorias/pendientes")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ADMIN"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].nombre").value("Miel"))
                .andExpect(jsonPath("$[0].creadaPorEmpresaNombre").value("Sigcholac"));

        CategoriaResponseDto dtoAprobada = new CategoriaResponseDto();
        dtoAprobada.setId(7L);
        dtoAprobada.setEstado("APROBADA");
        when(categoriaService.aprobarCategoria(7L)).thenReturn(pendiente);
        when(categoriaMapper.toDto(pendiente)).thenReturn(dtoAprobada);

        mockMvc.perform(put("/api/categorias/7/aprobar")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ADMIN"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("APROBADA"));

        CategoriaResponseDto dtoRechazada = new CategoriaResponseDto();
        dtoRechazada.setId(7L);
        dtoRechazada.setEstado("RECHAZADA");
        dtoRechazada.setMotivoRechazo("Duplicada");
        when(categoriaService.rechazarCategoria(7L, "Duplicada")).thenReturn(pendiente);
        when(categoriaMapper.toDto(pendiente)).thenReturn(dtoRechazada);

        mockMvc.perform(put("/api/categorias/7/rechazar")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ADMIN")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"motivo\":\"Duplicada\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("RECHAZADA"))
                .andExpect(jsonPath("$.motivoRechazo").value("Duplicada"));
    }

    @Test
    void solicitudDuplicadaOLimiteDevuelveConflict409() throws Exception {
        Categoria c = new Categoria();
        c.setNombre("Lacteos");
        when(categoriaMapper.toEntity(any())).thenReturn(c);
        when(productoAuthorizationService.getAuthenticatedCompanyId(any())).thenReturn(Optional.of(2L));
        when(categoriaService.solicitarCategoria(any(), eq(2L)))
                .thenThrow(new CategoriaConflictException("Ya existe una categoría aprobada equivalente: 'Lácteos'."));

        mockMvc.perform(post("/api/categorias")
                        .with(jwt().jwt(t -> t.claim("empresaId", 2L))
                                .authorities(new SimpleGrantedAuthority("ROLE_EMP")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombre\":\"Lacteos\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.codigo").value("CONFLICT"))
                .andExpect(jsonPath("$.mensaje").value("Ya existe una categoría aprobada equivalente: 'Lácteos'."));
    }

    @Test
    void emprendedorListaSusSolicitudes() throws Exception {
        Categoria propia = new Categoria();
        propia.setId(20L);
        propia.setNombre("Artesanía Local");
        propia.setEstado(EstadoCategoria.PENDIENTE);
        propia.setCreadaPorEmpresaId(2L);

        CategoriaResponseDto dto = new CategoriaResponseDto();
        dto.setId(20L);
        dto.setNombre("Artesanía Local");
        dto.setEstado("PENDIENTE");
        dto.setCreadaPorEmpresaId(2L);

        when(productoAuthorizationService.getAuthenticatedCompanyId(any())).thenReturn(Optional.of(2L));
        when(categoriaService.listarMisSolicitudes(2L)).thenReturn(List.of(propia));
        when(categoriaMapper.toDto(propia)).thenReturn(dto);

        mockMvc.perform(get("/api/categorias/mis-solicitudes")
                        .with(jwt().jwt(t -> t.claim("empresaId", 2L))
                                .authorities(new SimpleGrantedAuthority("ROLE_EMP"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].nombre").value("Artesanía Local"))
                .andExpect(jsonPath("$[0].estado").value("PENDIENTE"));
    }
}
