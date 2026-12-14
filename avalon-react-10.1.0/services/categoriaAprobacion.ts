// Reglas puras del flujo de solicitud y aprobación de categorías (REQ-08 / REQ-09 / REQ-10).

export type EstadoCategoria = 'PENDIENTE' | 'APROBADA' | 'RECHAZADA';

export const MAX_SOLICITUDES_PENDIENTES = 5;
export const MAX_MOTIVO_RECHAZO = 255;

export interface CategoriaConEstado {
    nombre?: string | null;
    estado?: EstadoCategoria | string | null;
}

/**
 * Normaliza un nombre para detectar equivalencias locales antes de enviar al servidor
 * (espacios, tildes, mayúsculas y plural simple terminado en 's').
 */
export function normalizarNombreCategoria(nombre?: string | null): string {
    if (!nombre) return '';
    const colapsado = nombre.trim().replace(/\s+/g, ' ');
    if (!colapsado) return '';
    const sinTildes = colapsado.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return sinTildes
        .toLowerCase()
        .split(' ')
        .map((palabra) => (palabra.length > 3 && palabra.endsWith('s') ? palabra.slice(0, -1) : palabra))
        .join(' ');
}

export function etiquetaEstadoCategoria(estado?: EstadoCategoria | string | null): string {
    switch (estado) {
        case 'PENDIENTE':
            return 'Pendiente';
        case 'RECHAZADA':
            return 'Rechazada';
        case 'APROBADA':
        default:
            return 'Aprobada';
    }
}

export function severidadEstadoCategoria(
    estado?: EstadoCategoria | string | null
): 'success' | 'warning' | 'danger' | 'info' {
    switch (estado) {
        case 'PENDIENTE':
            return 'warning';
        case 'RECHAZADA':
            return 'danger';
        case 'APROBADA':
        default:
            return 'success';
    }
}

export function contarSolicitudesPendientes(solicitudes?: CategoriaConEstado[] | null): number {
    if (!Array.isArray(solicitudes)) return 0;
    return solicitudes.filter((item) => item?.estado === 'PENDIENTE').length;
}

export function puedeSolicitarCategoria(solicitudes?: CategoriaConEstado[] | null): boolean {
    return contarSolicitudesPendientes(solicitudes) < MAX_SOLICITUDES_PENDIENTES;
}

export function validarMotivoRechazo(motivo?: string | null): string | null {
    if (!motivo) return null;
    const limpio = motivo.trim();
    if (!limpio) return null;
    if (limpio.length > MAX_MOTIVO_RECHAZO) {
        return `El motivo no puede superar ${MAX_MOTIVO_RECHAZO} caracteres`;
    }
    return null;
}
