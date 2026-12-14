package com.example.msvc_producto.presentation.controller;

import com.example.msvc_producto.application.dto.CategoriaRechazoRequestDto;
import com.example.msvc_producto.application.dto.CategoriaRequestDto;
import com.example.msvc_producto.application.dto.CategoriaResponseDto;
import com.example.msvc_producto.application.dto.PageResponseDto;
import com.example.msvc_producto.application.mapper.CategoriaMapper;
import com.example.msvc_producto.application.service.CategoriaCatalogoQueryService;
import com.example.msvc_producto.application.service.ProductoAuthorizationService;
import com.example.msvc_producto.application.util.PaginationUtils;
import com.example.msvc_producto.domain.model.Categoria;
import com.example.msvc_producto.domain.model.Empresa;
import com.example.msvc_producto.domain.repository.EmpresaRepository;
import com.example.msvc_producto.domain.service.CategoriaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/categorias")
@Tag(name = "Categorías", description = "API para gestionar categorías de productos")
public class CategoriaController {

    @Autowired
    private CategoriaService categoriaService;
    @Autowired
    private CategoriaMapper categoriaMapper;
    @Autowired
    private CategoriaCatalogoQueryService categoriaCatalogoQueryService;
    @Autowired
    private ProductoAuthorizationService productoAuthorizationService;
    @Autowired(required = false)
    private EmpresaRepository empresaRepository;

    @PostMapping
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_EMP')")
    @Operation(summary = "Crear categoría (admin aprueba directo, emprendedor queda PENDIENTE)")
    public ResponseEntity<CategoriaResponseDto> crearCategoria(
            @Valid @RequestBody CategoriaRequestDto requestDto,
            Authentication authentication) {
        Categoria categoria = categoriaMapper.toEntity(requestDto);
        Categoria categoriaCreada;
        if (esAdministrador(authentication)) {
            categoriaCreada = categoriaService.crearCategoria(categoria);
        } else {
            Long empresaId = productoAuthorizationService.getAuthenticatedCompanyId(authentication)
                    .orElseThrow(() -> new AccessDeniedException("No se encontró una empresa asociada en la sesión"));
            categoriaCreada = categoriaService.solicitarCategoria(categoria, empresaId);
        }
        return new ResponseEntity<>(enriquecerNombreEmpresa(categoriaMapper.toDto(categoriaCreada), null),
                HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    @Operation(summary = "Actualizar una categoría existente")
    public ResponseEntity<CategoriaResponseDto> actualizarCategoria(
            @PathVariable Long id,
            @Valid @RequestBody CategoriaRequestDto requestDto) {
        Categoria categoria = categoriaMapper.toEntity(requestDto, id);
        Categoria categoriaActualizada = categoriaService.actualizarCategoria(id, categoria);
        return ResponseEntity.ok(enriquecerNombreEmpresa(categoriaMapper.toDto(categoriaActualizada), null));
    }

    @GetMapping("/pendientes")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    @Operation(summary = "Listar solicitudes de categorías pendientes de aprobación")
    public ResponseEntity<List<CategoriaResponseDto>> listarPendientes() {
        List<CategoriaResponseDto> respuesta = mapearConNombresEmpresa(categoriaService.listarCategoriasPendientes());
        return ResponseEntity.ok(respuesta);
    }

    @GetMapping("/mis-solicitudes")
    @PreAuthorize("hasAuthority('ROLE_EMP')")
    @Operation(summary = "Listar solicitudes de categorías del emprendedor autenticado")
    public ResponseEntity<List<CategoriaResponseDto>> listarMisSolicitudes(Authentication authentication) {
        Long empresaId = productoAuthorizationService.getAuthenticatedCompanyId(authentication)
                .orElseThrow(() -> new AccessDeniedException("No se encontró una empresa asociada en la sesión"));
        List<CategoriaResponseDto> respuesta = mapearConNombresEmpresa(
                categoriaService.listarMisSolicitudes(empresaId));
        return ResponseEntity.ok(respuesta);
    }

    @GetMapping("/disponibles")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_EMP')")
    @Operation(summary = "Listar categorías aprobadas más solicitudes pendientes propias para el formulario de productos")
    public ResponseEntity<List<CategoriaResponseDto>> listarDisponibles(Authentication authentication) {
        boolean esAdmin = esAdministrador(authentication);
        Long empresaId = esAdmin ? null : productoAuthorizationService.getAuthenticatedCompanyId(authentication)
                .orElseThrow(() -> new AccessDeniedException("No se encontró una empresa asociada en la sesión"));
        List<CategoriaResponseDto> respuesta = mapearConNombresEmpresa(
                categoriaService.listarCategoriasDisponibles(empresaId, esAdmin));
        return ResponseEntity.ok(respuesta);
    }

    @PutMapping("/{id}/aprobar")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    @Operation(summary = "Aprobar una solicitud de categoría e invalidar caché del catálogo")
    public ResponseEntity<CategoriaResponseDto> aprobarCategoria(@PathVariable Long id) {
        Categoria aprobada = categoriaService.aprobarCategoria(id);
        return ResponseEntity.ok(enriquecerNombreEmpresa(categoriaMapper.toDto(aprobada), null));
    }

    @PutMapping("/{id}/rechazar")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    @Operation(summary = "Rechazar una solicitud de categoría con motivo opcional")
    public ResponseEntity<CategoriaResponseDto> rechazarCategoria(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) CategoriaRechazoRequestDto requestDto) {
        String motivo = requestDto != null ? requestDto.getMotivo() : null;
        Categoria rechazada = categoriaService.rechazarCategoria(id, motivo);
        return ResponseEntity.ok(enriquecerNombreEmpresa(categoriaMapper.toDto(rechazada), null));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Obtener una categoría por su ID")
    public ResponseEntity<CategoriaResponseDto> obtenerCategoriaPorId(
            @PathVariable Long id,
            Authentication authentication) {
        if (esAdministrador(authentication)) {
            Categoria categoria = categoriaService.obtenerCategoriaPorId(id);
            return ResponseEntity.ok(enriquecerNombreEmpresa(categoriaMapper.toDto(categoria), null));
        }
        return ResponseEntity.ok(categoriaCatalogoQueryService.obtenerCategoriaPorId(id));
    }

    private static final Map<String, String> CATEGORIA_SORT_FIELDS = Map.of(
            "id", "id",
            "nombre", "nombre",
            "activo", "activo",
            "estado", "estado",
            "fechaCreacion", "fechaCreacion",
            "fechaActualizacion", "fechaActualizacion"
    );

    @GetMapping
    @Operation(summary = "Listar todas las categorías aprobadas")
    public ResponseEntity<List<CategoriaResponseDto>> listarCategorias() {
        return ResponseEntity.ok(categoriaCatalogoQueryService.listarCategorias());
    }

    @GetMapping("/paginado")
    @Operation(summary = "Listar categorías aprobadas paginadas (contrato A-19)")
    public ResponseEntity<PageResponseDto<CategoriaResponseDto>> listarCategoriasPaginado(
            @RequestParam(defaultValue = "0") Integer page,
            @RequestParam(defaultValue = "10") Integer size,
            @RequestParam(defaultValue = "id,desc") String sort,
            @RequestParam(required = false) String q) {
        Pageable pageable = PaginationUtils.createPageable(
                page, size, sort,
                PaginationUtils.DEFAULT_MANAGEMENT_SIZE,
                "id", Sort.Direction.DESC, CATEGORIA_SORT_FIELDS);
        Page<Categoria> result = categoriaService.listarCategoriasPaginado(q, pageable);
        return ResponseEntity.ok(PageResponseDto.fromPage(result, categoriaMapper::toDto));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    @Operation(summary = "Eliminar una categoría")
    public ResponseEntity<Void> eliminarCategoria(@PathVariable Long id) {
        categoriaService.eliminarCategoria(id);
        return ResponseEntity.noContent().build();
    }

    private boolean esAdministrador(Authentication authentication) {
        return authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
    }

    private List<CategoriaResponseDto> mapearConNombresEmpresa(List<Categoria> categorias) {
        Map<Long, String> nombresPorId = cargarNombresEmpresas();
        return categorias.stream()
                .map(c -> enriquecerNombreEmpresa(categoriaMapper.toDto(c), nombresPorId))
                .toList();
    }

    private CategoriaResponseDto enriquecerNombreEmpresa(
            CategoriaResponseDto dto,
            Map<Long, String> nombresPrecargados) {
        if (dto == null || dto.getCreadaPorEmpresaId() == null) {
            return dto;
        }
        Map<Long, String> mapa = nombresPrecargados != null ? nombresPrecargados : cargarNombresEmpresas();
        String nombre = mapa.get(dto.getCreadaPorEmpresaId());
        if (nombre != null && !nombre.isBlank()) {
            dto.setCreadaPorEmpresaNombre(nombre);
        }
        return dto;
    }

    private Map<Long, String> cargarNombresEmpresas() {
        Map<Long, String> mapa = new HashMap<>();
        if (empresaRepository == null) {
            return mapa;
        }
        for (Empresa empresa : empresaRepository.findAll()) {
            if (empresa.getId() != null) {
                mapa.put(empresa.getId(), empresa.getNombre());
            }
        }
        return mapa;
    }
}
