import authService from './authService';
import { GATEWAY_API_URL, PageResponse, PaginationParams, buildPaginationQuery } from './apiConfig';
import { EstadoCategoria } from './categoriaAprobacion';
const API_BASE_URL = GATEWAY_API_URL;

// =====================================
// INTERFACES PARA CATEGORÍAS
// =====================================
export interface Categoria {
    id: number;
    nombre: string;
    descripcion: string;
    activo: boolean;
    estado?: EstadoCategoria;
    creadaPorEmpresaId?: number | null;
    creadaPorEmpresaNombre?: string | null;
    motivoRechazo?: string | null;
    fechaCreacion: string;
    fechaActualizacion: string;
}

export interface CategoriaRequest {
    nombre: string;
    descripcion?: string;
    activo?: boolean;
}

// =====================================
// INTERFACES PARA EMPRESAS
// =====================================
export interface Empresa {
    id: number;
    nombre: string;
    ruc: string;
    direccion: string;
    telefono: string;
    email: string;
    activo: boolean;
    fechaCreacion: string;
    fechaActualizacion: string;
}

export interface EmpresaRequest {
    nombre: string;
    ruc: string;
    direccion?: string;
    telefono?: string;
    email?: string;
    activo?: boolean;
}

// =====================================
// INTERFACE GENÉRICA PARA RESPUESTAS
// =====================================
export interface ApiResponse<T> {
    success: boolean;
    message: string;
    data?: T;
    status?: number;
}

class CategoriasEmpresasService {
    
    // =====================================
    // MÉTODOS AUXILIARES
    // =====================================
    
    private async makeRequest<T>(url: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
        try {
            const response = await fetch(`${API_BASE_URL}${url}`, {
                headers: {
                    ...authService.getAuthHeaders(),
                    ...options.headers,
                },
                ...options,
            });

            if (!response.ok) {
                const errorMsg = await authService.extractErrorMessage(response, `Error ${response.status}: Error desconocido`);
                return {
                    success: false,
                    status: response.status,
                    message: errorMsg,
                };
            }

            // Si es DELETE y no hay contenido, retornar éxito
            if (response.status === 204) {
                return {
                    success: true,
                    status: response.status,
                    message: 'Operación exitosa',
                };
            }

            const data = await response.json();
            return {
                success: true,
                status: response.status,
                message: 'Operación exitosa',
                data,
            };
        } catch (error) {
            console.error('Error en la petición:', error);
            return {
                success: false,
                message: 'Error de conexión con el servidor',
            };
        }
    }

    // Formatear fecha para mostrar
    formatearFecha(fecha: string): string {
        try {
            const date = new Date(fecha);
            return date.toLocaleDateString('es-ES', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        } catch {
            return 'Fecha inválida';
        }
    }

    // =====================================
    // MÉTODOS PARA CATEGORÍAS
    // =====================================
    
    async obtenerCategorias(): Promise<ApiResponse<Categoria[]>> {
        return this.makeRequest<Categoria[]>('/categorias');
    }

    async obtenerCategoriasPaginado(params?: PaginationParams): Promise<ApiResponse<PageResponse<Categoria>>> {
        const query = buildPaginationQuery({
            page: params?.page ?? 0,
            size: params?.size ?? 10,
            sort: params?.sort ?? 'id,desc',
            q: params?.q
        });
        return this.makeRequest<PageResponse<Categoria>>(`/categorias/paginado${query}`);
    }

    async obtenerCategoriaPorId(id: number): Promise<ApiResponse<Categoria>> {
        return this.makeRequest<Categoria>(`/categorias/${id}`);
    }

    async crearCategoria(categoria: CategoriaRequest): Promise<ApiResponse<Categoria>> {
        return this.makeRequest<Categoria>('/categorias', {
            method: 'POST',
            body: JSON.stringify({
                ...categoria,
                activo: categoria.activo ?? true
            }),
        });
    }

    async actualizarCategoria(id: number, categoria: CategoriaRequest): Promise<ApiResponse<Categoria>> {
        return this.makeRequest<Categoria>(`/categorias/${id}`, {
            method: 'PUT',
            body: JSON.stringify(categoria),
        });
    }

    async eliminarCategoria(id: number): Promise<ApiResponse<void>> {
        return this.makeRequest<void>(`/categorias/${id}`, {
            method: 'DELETE',
        });
    }

    async solicitarCategoria(categoria: Pick<CategoriaRequest, 'nombre' | 'descripcion'>): Promise<ApiResponse<Categoria>> {
        return this.makeRequest<Categoria>('/categorias', {
            method: 'POST',
            body: JSON.stringify({
                nombre: categoria.nombre,
                descripcion: categoria.descripcion
            }),
        });
    }

    async obtenerCategoriasPendientes(): Promise<ApiResponse<Categoria[]>> {
        return this.makeRequest<Categoria[]>('/categorias/pendientes');
    }

    async obtenerMisSolicitudesCategorias(): Promise<ApiResponse<Categoria[]>> {
        return this.makeRequest<Categoria[]>('/categorias/mis-solicitudes');
    }

    async obtenerCategoriasDisponibles(): Promise<ApiResponse<Categoria[]>> {
        return this.makeRequest<Categoria[]>('/categorias/disponibles');
    }

    async aprobarCategoria(id: number): Promise<ApiResponse<Categoria>> {
        return this.makeRequest<Categoria>(`/categorias/${id}/aprobar`, {
            method: 'PUT',
        });
    }

    async rechazarCategoria(id: number, motivo?: string): Promise<ApiResponse<Categoria>> {
        return this.makeRequest<Categoria>(`/categorias/${id}/rechazar`, {
            method: 'PUT',
            body: JSON.stringify({
                motivo: motivo?.trim() || undefined
            }),
        });
    }

    // =====================================
    // MÉTODOS PARA EMPRESAS
    // =====================================
    
    async obtenerEmpresas(): Promise<ApiResponse<Empresa[]>> {
        const res = await this.makeRequest<Empresa[]>('/empresas');
        if (res.success && res.data && !authService.isAdmin() && authService.hasRole('ROLE_EMP')) {
            const userEmpresaId = authService.getEmpresaId();
            if (userEmpresaId) {
                res.data = res.data.filter((e) => Number(e.id) === Number(userEmpresaId));
            } else {
                res.data = [];
            }
        }
        return res;
    }

    async obtenerEmpresasPaginado(params?: PaginationParams): Promise<ApiResponse<PageResponse<Empresa>>> {
        const query = buildPaginationQuery({
            page: params?.page ?? 0,
            size: params?.size ?? 10,
            sort: params?.sort ?? 'id,desc',
            q: params?.q
        });
        const res = await this.makeRequest<PageResponse<Empresa>>(`/empresas/paginado${query}`);
        if (res.success && res.data && !authService.isAdmin() && authService.hasRole('ROLE_EMP')) {
            const userEmpresaId = authService.getEmpresaId();
            const filtered = userEmpresaId
                ? res.data.content.filter((e) => Number(e.id) === Number(userEmpresaId))
                : [];
            res.data = {
                ...res.data,
                content: filtered,
                totalElements: filtered.length,
                totalPages: filtered.length > 0 ? 1 : 0,
                empty: filtered.length === 0
            };
        }
        return res;
    }

    async obtenerEmpresaPorId(id: number): Promise<ApiResponse<Empresa>> {
        if (!authService.isAdmin() && !authService.canManageEmpresa(id)) {
            return {
                success: false,
                status: 403,
                message: 'Acceso denegado (403): No tienes permisos para consultar o editar otra empresa.'
            };
        }
        return this.makeRequest<Empresa>(`/empresas/${id}`);
    }

    async crearEmpresa(empresa: EmpresaRequest): Promise<ApiResponse<Empresa>> {
        if (!authService.isAdmin()) {
            return {
                success: false,
                status: 403,
                message: 'Acceso denegado (403): Solo un administrador puede registrar nuevas empresas.'
            };
        }
        return this.makeRequest<Empresa>('/empresas', {
            method: 'POST',
            body: JSON.stringify({
                ...empresa,
                activo: empresa.activo ?? true
            }),
        });
    }

    async actualizarEmpresa(id: number, empresa: EmpresaRequest): Promise<ApiResponse<Empresa>> {
        if (!authService.isAdmin() && !authService.canManageEmpresa(id)) {
            return {
                success: false,
                status: 403,
                message: 'Acceso denegado (403): No tienes permisos para modificar los datos de otra empresa.'
            };
        }
        return this.makeRequest<Empresa>(`/empresas/${id}`, {
            method: 'PUT',
            body: JSON.stringify(empresa),
        });
    }

    /**
     * Datos que el EMPRENDEDOR puede editar de su empresa (A-02): nombre y contacto.
     * El RUC y el estado activo solo los cambia el administrador con actualizarEmpresa().
     */
    async actualizarDatosContactoEmpresa(
        id: number,
        datos: { nombre: string; direccion?: string; telefono?: string; email?: string }
    ): Promise<ApiResponse<Empresa>> {
        if (!authService.isAdmin() && !authService.canManageEmpresa(id)) {
            return {
                success: false,
                status: 403,
                message: 'Acceso denegado (403): No tienes permisos para modificar los datos de otra empresa.'
            };
        }
        return this.makeRequest<Empresa>(`/empresas/${id}/contacto`, {
            method: 'PUT',
            body: JSON.stringify({
                nombre: datos.nombre,
                direccion: datos.direccion,
                telefono: datos.telefono,
                email: datos.email
            }),
        });
    }

    async eliminarEmpresa(id: number): Promise<ApiResponse<void>> {
        if (!authService.isAdmin()) {
            return {
                success: false,
                status: 403,
                message: 'Acceso denegado (403): Solo un administrador puede eliminar empresas.'
            };
        }
        return this.makeRequest<void>(`/empresas/${id}`, {
            method: 'DELETE',
        });
    }
}

// Exportar una instancia única del servicio
const categoriasEmpresasService = new CategoriasEmpresasService();
export default categoriasEmpresasService;
