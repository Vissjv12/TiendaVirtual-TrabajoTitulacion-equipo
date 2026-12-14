// REQ-08 / REQ-09 / REQ-10: flujo de solicitud y aprobación de categorías. Ejecutar con: npm test
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    MAX_SOLICITUDES_PENDIENTES,
    normalizarNombreCategoria,
    etiquetaEstadoCategoria,
    severidadEstadoCategoria,
    contarSolicitudesPendientes,
    puedeSolicitarCategoria,
    validarMotivoRechazo
} from '../services/categoriaAprobacion.ts';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const leer = (rel) => readFileSync(join(RAIZ, rel), 'utf8');

describe('reglas de solicitud y aprobación de categorías', () => {
    test('normalizarNombreCategoria detecta equivalencias con tildes, mayúsculas, espacios y plural', () => {
        assert.equal(normalizarNombreCategoria('  Artesanía  '), normalizarNombreCategoria('artesanias'));
        assert.equal(normalizarNombreCategoria('Lácteos Frescos'), normalizarNombreCategoria('lacteo fresco'));
        assert.equal(normalizarNombreCategoria('   '), '');
    });

    test('etiqueta y severidad corresponden a PENDIENTE / APROBADA / RECHAZADA', () => {
        assert.equal(etiquetaEstadoCategoria('PENDIENTE'), 'Pendiente');
        assert.equal(severidadEstadoCategoria('PENDIENTE'), 'warning');
        assert.equal(etiquetaEstadoCategoria('RECHAZADA'), 'Rechazada');
        assert.equal(severidadEstadoCategoria('RECHAZADA'), 'danger');
        assert.equal(etiquetaEstadoCategoria('APROBADA'), 'Aprobada');
        assert.equal(severidadEstadoCategoria('APROBADA'), 'success');
    });

    test('controla el límite máximo de 5 solicitudes pendientes por empresa', () => {
        const cuatroPendientes = [
            { nombre: 'A', estado: 'PENDIENTE' },
            { nombre: 'B', estado: 'PENDIENTE' },
            { nombre: 'C', estado: 'PENDIENTE' },
            { nombre: 'D', estado: 'PENDIENTE' },
            { nombre: 'E', estado: 'APROBADA' },
            { nombre: 'F', estado: 'RECHAZADA' }
        ];
        assert.equal(contarSolicitudesPendientes(cuatroPendientes), 4);
        assert.equal(puedeSolicitarCategoria(cuatroPendientes), true);

        const cincoPendientes = [...cuatroPendientes, { nombre: 'G', estado: 'PENDIENTE' }];
        assert.equal(contarSolicitudesPendientes(cincoPendientes), MAX_SOLICITUDES_PENDIENTES);
        assert.equal(puedeSolicitarCategoria(cincoPendientes), false);
    });

    test('validarMotivoRechazo valida longitud máxima de 255 caracteres', () => {
        assert.equal(validarMotivoRechazo(''), null);
        assert.equal(validarMotivoRechazo('Ya existe equivalente'), null);
        assert.match(validarMotivoRechazo('x'.repeat(256)) || '', /255/);
    });
});

describe('integración frontend de categorías con aprobación', () => {
    test('categoriasEmpresasService expone solicitud, mis-solicitudes, pendientes, aprobar y rechazar', () => {
        const servicio = leer('services/categoriasEmpresasService.ts');
        assert.match(servicio, /\/categorias\/pendientes/);
        assert.match(servicio, /\/categorias\/mis-solicitudes/);
        assert.match(servicio, /\/categorias\/\$\{id\}\/aprobar/);
        assert.match(servicio, /\/categorias\/\$\{id\}\/rechazar/);
    });

    test('vistas de emprendedor habilitan solicitud y pestaña Mis Solicitudes', () => {
        const listadoEmp = leer('app/(full-page)/emprendedor/categorias/page.tsx');
        const crearEmp = leer('app/(full-page)/emprendedor/categorias/crear/page.tsx');
        assert.match(listadoEmp, /Solicitar Categoría/);
        assert.match(listadoEmp, /Mis Solicitudes/);
        assert.match(crearEmp, /Quedará pendiente de revisión del administrador/);
    });

    test('vista de administrador incluye bandeja de Solicitudes Pendientes con Aprobar y Rechazar', () => {
        const adminPage = leer('app/(full-page)/administrador/categorias/page.tsx');
        assert.match(adminPage, /Solicitudes Pendientes/);
        assert.match(adminPage, /aprobarCategoria/);
        assert.match(adminPage, /rechazarCategoria/);
    });
});
