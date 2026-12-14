'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Card } from 'primereact/card';
import { Button } from 'primereact/button';
import { DataTable, DataTableStateEvent } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Toast } from 'primereact/toast';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';
import { Badge } from 'primereact/badge';
import { Tag } from 'primereact/tag';
import { Skeleton } from 'primereact/skeleton';
import { Toolbar } from 'primereact/toolbar';
import { TabView, TabPanel } from 'primereact/tabview';
import { Message } from 'primereact/message';
import { confirmDialog, ConfirmDialog } from 'primereact/confirmdialog';
import { toApiSortParam } from '../../../../services/apiConfig';
import categoriasEmpresasService, { Categoria } from '../../../../services/categoriasEmpresasService';
import authService from '../../../../services/authService';
import {
    MAX_SOLICITUDES_PENDIENTES,
    contarSolicitudesPendientes,
    etiquetaEstadoCategoria,
    puedeSolicitarCategoria,
    severidadEstadoCategoria
} from '../../../../services/categoriaAprobacion';

const CategoriasPage: React.FC = () => {
    const router = useRouter();
    const toast = useRef<Toast>(null);

    const [mounted, setMounted] = useState(false);
    const [isAdmin, setIsAdmin] = useState(false);
    const [isEmprendedor, setIsEmprendedor] = useState(false);

    // Estados principales (categorías aprobadas)
    const [categorias, setCategorias] = useState<Categoria[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [debouncedSearch, setDebouncedSearch] = useState<string>('');
    const [first, setFirst] = useState<number>(0);
    const [rows, setRows] = useState<number>(10);
    const [totalRecords, setTotalRecords] = useState<number>(0);
    const [sortField, setSortField] = useState<string>('id');
    const [sortOrder, setSortOrder] = useState<1 | -1>(1);

    // Estado de solicitudes propias del emprendedor
    const [misSolicitudes, setMisSolicitudes] = useState<Categoria[]>([]);
    const [loadingSolicitudes, setLoadingSolicitudes] = useState(false);
    const [activeTab, setActiveTab] = useState<number>(0);

    // Modal de detalles
    const [selectedCategoria, setSelectedCategoria] = useState<Categoria | null>(null);
    const [detailVisible, setDetailVisible] = useState(false);

    useEffect(() => {
        setIsAdmin(authService.isAdmin());
        setIsEmprendedor(authService.hasRole('ROLE_EMP') && !authService.isAdmin());
        setMounted(true);
    }, []);

    // Debounce búsqueda
    useEffect(() => {
        const timer = setTimeout(() => {
            setFirst(0);
            setDebouncedSearch(searchTerm);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    const cargarCategorias = useCallback(async () => {
        setLoading(true);
        try {
            const page = Math.floor(first / rows);
            const sort = toApiSortParam(sortField, sortOrder, 'id,asc');
            const response = await categoriasEmpresasService.obtenerCategoriasPaginado({
                page,
                size: rows,
                sort,
                q: debouncedSearch.trim() || undefined
            });

            if (response.success && response.data) {
                setCategorias(response.data.content || []);
                setTotalRecords(response.data.totalElements ?? 0);
            } else {
                toast.current?.show({
                    severity: 'error',
                    summary: 'Error',
                    detail: response.message || 'Error cargando categorías',
                    life: 3000
                });
            }
        } catch (error) {
            console.error('❌ Error cargando categorías:', error);
            toast.current?.show({
                severity: 'error',
                summary: 'Error',
                detail: 'Error de conexión con el servidor',
                life: 3000
            });
        } finally {
            setLoading(false);
        }
    }, [first, rows, sortField, sortOrder, debouncedSearch]);

    const cargarMisSolicitudes = useCallback(async () => {
        if (!mounted || !isEmprendedor) return;
        setLoadingSolicitudes(true);
        try {
            const response = await categoriasEmpresasService.obtenerMisSolicitudesCategorias();
            if (response.success && response.data) {
                setMisSolicitudes(response.data);
            } else {
                toast.current?.show({
                    severity: 'error',
                    summary: 'Error',
                    detail: response.message || 'Error cargando solicitudes de categorías',
                    life: 3000
                });
            }
        } catch (error) {
            console.error('❌ Error cargando mis solicitudes:', error);
        } finally {
            setLoadingSolicitudes(false);
        }
    }, [mounted, isEmprendedor]);

    useEffect(() => {
        cargarCategorias();
    }, [cargarCategorias]);

    useEffect(() => {
        cargarMisSolicitudes();
    }, [cargarMisSolicitudes]);

    const pendientesCount = contarSolicitudesPendientes(misSolicitudes);
    const puedeSolicitar = puedeSolicitarCategoria(misSolicitudes);

    const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSearchTerm(e.target.value);
    };

    const handlePage = (event: DataTableStateEvent) => {
        setFirst(event.first ?? 0);
        setRows(event.rows ?? 10);
    };

    const handleSort = (event: DataTableStateEvent) => {
        setFirst(0);
        setSortField(event.sortField || 'id');
        setSortOrder((event.sortOrder === -1 ? -1 : 1) as 1 | -1);
    };

    const confirmarEliminacion = (categoria: Categoria) => {
        confirmDialog({
            message: `¿Estás seguro de que deseas eliminar la categoría "${categoria.nombre}"?`,
            header: 'Confirmar Eliminación',
            icon: 'pi pi-exclamation-triangle',
            acceptClassName: 'p-button-danger',
            acceptLabel: 'Sí, eliminar',
            rejectLabel: 'Cancelar',
            accept: () => eliminarCategoria(categoria.id)
        });
    };

    const eliminarCategoria = async (id: number) => {
        try {
            const response = await categoriasEmpresasService.eliminarCategoria(id);

            if (response.success) {
                await cargarCategorias();
                toast.current?.show({
                    severity: 'success',
                    summary: 'Éxito',
                    detail: 'Categoría eliminada exitosamente',
                    life: 3000
                });
            } else {
                toast.current?.show({
                    severity: 'error',
                    summary: 'Error',
                    detail: response.message,
                    life: 3000
                });
            }
        } catch (error) {
            toast.current?.show({
                severity: 'error',
                summary: 'Error',
                detail: 'Error eliminando categoría',
                life: 3000
            });
        }
    };

    const verDetalles = (categoria: Categoria) => {
        setSelectedCategoria(categoria);
        setDetailVisible(true);
    };

    const statusBodyTemplate = (rowData: Categoria) => {
        return (
            <Badge
                value={rowData.activo ? 'Activo' : 'Inactivo'}
                severity={rowData.activo ? 'success' : 'danger'}
            />
        );
    };

    const approvalStatusTemplate = (rowData: Categoria) => {
        return (
            <Tag
                value={etiquetaEstadoCategoria(rowData.estado)}
                severity={severidadEstadoCategoria(rowData.estado)}
            />
        );
    };

    const actionBodyTemplate = (rowData: Categoria) => {
        return (
            <div className="flex gap-2">
                <Button
                    icon="pi pi-eye"
                    className="p-button-rounded p-button-info p-button-sm"
                    onClick={() => verDetalles(rowData)}
                    tooltip="Ver detalles"
                />
                {isAdmin && (
                    <>
                        <Button
                            icon="pi pi-pencil"
                            className="p-button-rounded p-button-success p-button-sm"
                            onClick={() => router.push(`/emprendedor/categorias/${rowData.id}/editar`)}
                            tooltip="Editar"
                        />
                        <Button
                            icon="pi pi-trash"
                            className="p-button-rounded p-button-danger p-button-sm"
                            onClick={() => confirmarEliminacion(rowData)}
                            tooltip="Eliminar"
                        />
                    </>
                )}
            </div>
        );
    };

    const leftToolbarTemplate = () => {
        return (
            <div className="flex align-items-center gap-2 flex-wrap">
                {mounted && isAdmin && (
                    <Button
                        label="Nueva Categoría"
                        icon="pi pi-plus"
                        className="p-button-success"
                        onClick={() => router.push('/emprendedor/categorias/crear')}
                    />
                )}
                {mounted && isEmprendedor && (
                    <Button
                        label="Solicitar Categoría"
                        icon="pi pi-plus"
                        className="p-button-success"
                        disabled={!puedeSolicitar}
                        tooltip={
                            !puedeSolicitar
                                ? `Alcanzaste el límite de ${MAX_SOLICITUDES_PENDIENTES} solicitudes pendientes`
                                : 'Proponer una nueva categoría para aprobación del administrador'
                        }
                        onClick={() => router.push('/emprendedor/categorias/crear')}
                    />
                )}
                <Button
                    label="Actualizar"
                    icon="pi pi-refresh"
                    className="p-button-outlined"
                    onClick={() => {
                        cargarCategorias();
                        cargarMisSolicitudes();
                    }}
                />
            </div>
        );
    };

    const rightToolbarTemplate = () => {
        if (activeTab === 1 && isEmprendedor) {
            return (
                <Tag
                    value={`Solicitudes pendientes: ${pendientesCount} / ${MAX_SOLICITUDES_PENDIENTES}`}
                    severity={puedeSolicitar ? 'info' : 'warning'}
                />
            );
        }
        return (
            <div className="flex align-items-center gap-2">
                <span className="p-input-icon-left">
                    <i className="pi pi-search" />
                    <InputText
                        value={searchTerm}
                        onChange={handleSearch}
                        placeholder="Buscar categorías..."
                        className="w-20rem"
                    />
                </span>
            </div>
        );
    };

    const renderSkeleton = () => (
        <div className="grid">
            {Array.from({ length: 8 }).map((_, index) => (
                <div key={index} className="col-12">
                    <Skeleton width="100%" height="4rem" className="mb-2" />
                </div>
            ))}
        </div>
    );

    const tablaAprobadas = loading && categorias.length === 0 ? (
        renderSkeleton()
    ) : (
        <DataTable
            value={categorias}
            lazy
            loading={loading}
            paginator
            first={first}
            rows={rows}
            totalRecords={totalRecords}
            rowsPerPageOptions={[5, 10, 25, 50]}
            onPage={handlePage}
            onSort={handleSort}
            sortField={sortField}
            sortOrder={sortOrder}
            emptyMessage="No se encontraron categorías aprobadas"
            responsiveLayout="scroll"
            className="p-datatable-sm"
            paginatorTemplate="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink CurrentPageReport RowsPerPageDropdown"
            currentPageReportTemplate="Mostrando {first} a {last} de {totalRecords} categorías"
        >
            <Column field="nombre" header="Nombre" sortable className="font-bold" />
            <Column field="descripcion" header="Descripción" />
            <Column field="activo" header="Estado" body={statusBodyTemplate} sortable />
            <Column
                field="fechaCreacion"
                header="Fecha Creación"
                sortable
                body={(rowData) => categoriasEmpresasService.formatearFecha(rowData.fechaCreacion)}
            />
            <Column
                body={actionBodyTemplate}
                header="Acciones"
                style={{ width: '150px' }}
                sortable={false}
            />
        </DataTable>
    );

    return (
        <div className="emprendedor-categorias">
            <Toast ref={toast} />
            <ConfirmDialog />

            {/* Header */}
            <div className="mb-4">
                <h1 className="text-3xl font-bold text-900 mb-2">
                    <i className="pi pi-tags text-primary mr-3"></i>
                    Gestión de Categorías
                </h1>
                <p className="text-600 text-lg">
                    Consulta las categorías aprobadas y solicita nuevas categorías para tu negocio
                </p>
            </div>

            {mounted && isEmprendedor && !puedeSolicitar && (
                <Message
                    severity="warn"
                    className="mb-3 w-full"
                    text={`Tienes ${pendientesCount} solicitudes en estado PENDIENTE (máximo ${MAX_SOLICITUDES_PENDIENTES}). Espera a que el administrador revise alguna antes de enviar una nueva.`}
                />
            )}

            <Card>
                <Toolbar
                    className="mb-4"
                    left={leftToolbarTemplate}
                    right={rightToolbarTemplate}
                />

                {mounted && isEmprendedor ? (
                    <TabView activeIndex={activeTab} onTabChange={(e) => setActiveTab(e.index)}>
                        <TabPanel header="Categorías Aprobadas">
                            {tablaAprobadas}
                        </TabPanel>
                        <TabPanel
                            header={
                                <span className="flex align-items-center gap-2">
                                    <span>Mis Solicitudes</span>
                                    <Badge value={pendientesCount} severity={puedeSolicitar ? 'info' : 'warning'} />
                                </span>
                            }
                        >
                            <DataTable
                                value={misSolicitudes}
                                loading={loadingSolicitudes}
                                emptyMessage="Aún no has enviado solicitudes de categorías"
                                responsiveLayout="scroll"
                                className="p-datatable-sm"
                                paginator
                                rows={10}
                            >
                                <Column field="nombre" header="Nombre" sortable className="font-bold" />
                                <Column
                                    field="descripcion"
                                    header="Descripción"
                                    body={(rowData: Categoria) => rowData.descripcion || 'Sin descripción'}
                                />
                                <Column field="estado" header="Aprobación" body={approvalStatusTemplate} sortable />
                                <Column
                                    field="motivoRechazo"
                                    header="Motivo de rechazo"
                                    body={(rowData: Categoria) =>
                                        rowData.estado === 'RECHAZADA'
                                            ? rowData.motivoRechazo || 'Sin motivo especificado'
                                            : '—'
                                    }
                                />
                                <Column
                                    field="fechaCreacion"
                                    header="Fecha de solicitud"
                                    sortable
                                    body={(rowData: Categoria) => categoriasEmpresasService.formatearFecha(rowData.fechaCreacion)}
                                />
                                <Column
                                    header="Detalles"
                                    body={(rowData: Categoria) => (
                                        <Button
                                            icon="pi pi-eye"
                                            className="p-button-rounded p-button-info p-button-sm"
                                            onClick={() => verDetalles(rowData)}
                                            tooltip="Ver detalles"
                                        />
                                    )}
                                />
                            </DataTable>
                        </TabPanel>
                    </TabView>
                ) : (
                    tablaAprobadas
                )}
            </Card>

            {/* Modal de detalles */}
            <Dialog
                header="Detalles de la Categoría"
                visible={detailVisible}
                style={{ width: '500px' }}
                modal
                onHide={() => setDetailVisible(false)}
            >
                {selectedCategoria && (
                    <div className="grid">
                        <div className="col-12">
                            <h3 className="text-2xl font-bold text-900 mb-3">
                                {selectedCategoria.nombre}
                            </h3>

                            <div className="mb-3">
                                <strong>Descripción:</strong>
                                <p className="mt-1 text-600">{selectedCategoria.descripcion || 'Sin descripción'}</p>
                            </div>

                            {selectedCategoria.estado && (
                                <div className="mb-3">
                                    <strong>Estado de aprobación:</strong>
                                    <div className="mt-1">
                                        <Tag
                                            value={etiquetaEstadoCategoria(selectedCategoria.estado)}
                                            severity={severidadEstadoCategoria(selectedCategoria.estado)}
                                        />
                                    </div>
                                    {selectedCategoria.estado === 'RECHAZADA' && selectedCategoria.motivoRechazo && (
                                        <p className="mt-2 text-red-600 mb-0">
                                            Motivo: {selectedCategoria.motivoRechazo}
                                        </p>
                                    )}
                                </div>
                            )}

                            <div className="grid">
                                <div className="col-6">
                                    <strong>Visibilidad:</strong>
                                    <div className="mt-1">
                                        <Badge
                                            value={selectedCategoria.activo ? 'Activo' : 'Inactivo'}
                                            severity={selectedCategoria.activo ? 'success' : 'danger'}
                                        />
                                    </div>
                                </div>
                                <div className="col-6">
                                    <strong>ID:</strong>
                                    <div className="mt-1 font-bold">#{selectedCategoria.id}</div>
                                </div>
                                <div className="col-6">
                                    <strong>Creado:</strong>
                                    <div className="mt-1 text-600">
                                        {categoriasEmpresasService.formatearFecha(selectedCategoria.fechaCreacion)}
                                    </div>
                                </div>
                                <div className="col-6">
                                    <strong>Actualizado:</strong>
                                    <div className="mt-1 text-600">
                                        {categoriasEmpresasService.formatearFecha(selectedCategoria.fechaActualizacion)}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </Dialog>
        </div>
    );
};

export default CategoriasPage;
