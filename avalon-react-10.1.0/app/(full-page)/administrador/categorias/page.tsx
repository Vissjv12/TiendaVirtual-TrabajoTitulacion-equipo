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
import { InputTextarea } from 'primereact/inputtextarea';
import { Badge } from 'primereact/badge';
import { Tag } from 'primereact/tag';
import { Skeleton } from 'primereact/skeleton';
import { Toolbar } from 'primereact/toolbar';
import { TabView, TabPanel } from 'primereact/tabview';
import { confirmDialog, ConfirmDialog } from 'primereact/confirmdialog';
import { toApiSortParam } from '../../../../services/apiConfig';
import categoriasEmpresasService, { Categoria } from '../../../../services/categoriasEmpresasService';
import {
    MAX_MOTIVO_RECHAZO,
    etiquetaEstadoCategoria,
    severidadEstadoCategoria,
    validarMotivoRechazo
} from '../../../../services/categoriaAprobacion';

const CategoriasPage: React.FC = () => {
    const router = useRouter();
    const toast = useRef<Toast>(null);

    // Categorías aprobadas (paginadas)
    const [categorias, setCategorias] = useState<Categoria[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [debouncedSearch, setDebouncedSearch] = useState<string>('');
    const [first, setFirst] = useState<number>(0);
    const [rows, setRows] = useState<number>(10);
    const [totalRecords, setTotalRecords] = useState<number>(0);
    const [sortField, setSortField] = useState<string>('id');
    const [sortOrder, setSortOrder] = useState<1 | -1>(1);

    // Solicitudes pendientes
    const [pendientes, setPendientes] = useState<Categoria[]>([]);
    const [loadingPendientes, setLoadingPendientes] = useState(false);
    const [activeTab, setActiveTab] = useState<number>(0);
    const [procesandoId, setProcesandoId] = useState<number | null>(null);

    // Modales
    const [selectedCategoria, setSelectedCategoria] = useState<Categoria | null>(null);
    const [detailVisible, setDetailVisible] = useState(false);
    const [rechazoVisible, setRechazoVisible] = useState(false);
    const [categoriaARechazar, setCategoriaARechazar] = useState<Categoria | null>(null);
    const [motivoRechazo, setMotivoRechazo] = useState<string>('');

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

    const cargarPendientes = useCallback(async () => {
        setLoadingPendientes(true);
        try {
            const response = await categoriasEmpresasService.obtenerCategoriasPendientes();
            if (response.success && response.data) {
                setPendientes(response.data);
            } else {
                toast.current?.show({
                    severity: 'error',
                    summary: 'Error',
                    detail: response.message || 'Error cargando solicitudes pendientes',
                    life: 3000
                });
            }
        } catch (error) {
            console.error('❌ Error cargando solicitudes pendientes:', error);
        } finally {
            setLoadingPendientes(false);
        }
    }, []);

    useEffect(() => {
        cargarCategorias();
    }, [cargarCategorias]);

    useEffect(() => {
        cargarPendientes();
    }, [cargarPendientes]);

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

    const confirmarAprobacion = (categoria: Categoria) => {
        confirmDialog({
            message: `¿Aprobar la categoría "${categoria.nombre}" para publicarla en el catálogo?`,
            header: 'Confirmar Aprobación',
            icon: 'pi pi-check-circle',
            acceptClassName: 'p-button-success',
            acceptLabel: 'Sí, aprobar',
            rejectLabel: 'Cancelar',
            accept: () => aprobarCategoria(categoria.id)
        });
    };

    const aprobarCategoria = async (id: number) => {
        setProcesandoId(id);
        try {
            const response = await categoriasEmpresasService.aprobarCategoria(id);
            if (response.success) {
                await Promise.all([cargarPendientes(), cargarCategorias()]);
                toast.current?.show({
                    severity: 'success',
                    summary: 'Categoría aprobada',
                    detail: 'La categoría ya está disponible en el catálogo público',
                    life: 3000
                });
            } else {
                toast.current?.show({
                    severity: 'error',
                    summary: 'Error',
                    detail: response.message || 'No se pudo aprobar la categoría',
                    life: 4000
                });
            }
        } finally {
            setProcesandoId(null);
        }
    };

    const abrirModalRechazo = (categoria: Categoria) => {
        setCategoriaARechazar(categoria);
        setMotivoRechazo('');
        setRechazoVisible(true);
    };

    const confirmarRechazo = async () => {
        if (!categoriaARechazar) return;
        const errorMotivo = validarMotivoRechazo(motivoRechazo);
        if (errorMotivo) {
            toast.current?.show({
                severity: 'warn',
                summary: 'Motivo inválido',
                detail: errorMotivo,
                life: 3000
            });
            return;
        }

        setProcesandoId(categoriaARechazar.id);
        try {
            const response = await categoriasEmpresasService.rechazarCategoria(
                categoriaARechazar.id,
                motivoRechazo
            );
            if (response.success) {
                setRechazoVisible(false);
                setCategoriaARechazar(null);
                setMotivoRechazo('');
                await Promise.all([cargarPendientes(), cargarCategorias()]);
                toast.current?.show({
                    severity: 'info',
                    summary: 'Solicitud rechazada',
                    detail: 'La solicitud fue rechazada correctamente',
                    life: 3000
                });
            } else {
                toast.current?.show({
                    severity: 'error',
                    summary: 'No se pudo rechazar',
                    detail: response.message || 'Error al rechazar la solicitud',
                    life: 4500
                });
            }
        } finally {
            setProcesandoId(null);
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

    const actionBodyTemplate = (rowData: Categoria) => {
        return (
            <div className="flex gap-2">
                <Button
                    icon="pi pi-eye"
                    className="p-button-rounded p-button-info p-button-sm"
                    onClick={() => verDetalles(rowData)}
                    tooltip="Ver detalles"
                />
                <Button
                    icon="pi pi-pencil"
                    className="p-button-rounded p-button-success p-button-sm"
                    onClick={() => router.push(`/administrador/categorias/${rowData.id}/editar`)}
                    tooltip="Editar"
                />
                <Button
                    icon="pi pi-trash"
                    className="p-button-rounded p-button-danger p-button-sm"
                    onClick={() => confirmarEliminacion(rowData)}
                    tooltip="Eliminar"
                />
            </div>
        );
    };

    const pendientesActionTemplate = (rowData: Categoria) => {
        const disabled = procesandoId === rowData.id;
        return (
            <div className="flex gap-2">
                <Button
                    icon="pi pi-check"
                    className="p-button-rounded p-button-success p-button-sm"
                    onClick={() => confirmarAprobacion(rowData)}
                    tooltip="Aprobar"
                    disabled={disabled}
                />
                <Button
                    icon="pi pi-times"
                    className="p-button-rounded p-button-danger p-button-sm"
                    onClick={() => abrirModalRechazo(rowData)}
                    tooltip="Rechazar"
                    disabled={disabled}
                />
                <Button
                    icon="pi pi-eye"
                    className="p-button-rounded p-button-info p-button-sm"
                    onClick={() => verDetalles(rowData)}
                    tooltip="Ver detalles"
                />
            </div>
        );
    };

    const leftToolbarTemplate = () => {
        return (
            <div className="flex align-items-center gap-2">
                <Button
                    label="Nueva Categoría"
                    icon="pi pi-plus"
                    className="p-button-success"
                    onClick={() => router.push('/administrador/categorias/crear')}
                />
                <Button
                    label="Actualizar"
                    icon="pi pi-refresh"
                    className="p-button-outlined"
                    onClick={() => {
                        cargarCategorias();
                        cargarPendientes();
                    }}
                />
            </div>
        );
    };

    const rightToolbarTemplate = () => {
        if (activeTab === 1) {
            return (
                <Tag
                    value={`Solicitudes pendientes: ${pendientes.length}`}
                    severity={pendientes.length > 0 ? 'warning' : 'success'}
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
                    Administra las categorías del catálogo y aprueba solicitudes de emprendedores
                </p>
            </div>

            <Card>
                <Toolbar
                    className="mb-4"
                    left={leftToolbarTemplate}
                    right={rightToolbarTemplate}
                />

                <TabView activeIndex={activeTab} onTabChange={(e) => setActiveTab(e.index)}>
                    <TabPanel header="Categorías Aprobadas">
                        {loading && categorias.length === 0 ? (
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
                                emptyMessage="No se encontraron categorías"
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
                        )}
                    </TabPanel>

                    <TabPanel
                        header={
                            <span className="flex align-items-center gap-2">
                                <span>Solicitudes Pendientes</span>
                                <Badge value={pendientes.length} severity={pendientes.length > 0 ? 'warning' : 'success'} />
                            </span>
                        }
                    >
                        <DataTable
                            value={pendientes}
                            loading={loadingPendientes}
                            emptyMessage="No hay solicitudes pendientes de revisión"
                            responsiveLayout="scroll"
                            className="p-datatable-sm"
                            paginator
                            rows={10}
                        >
                            <Column field="nombre" header="Nombre solicitado" sortable className="font-bold" />
                            <Column
                                field="descripcion"
                                header="Descripción"
                                body={(rowData: Categoria) => rowData.descripcion || 'Sin descripción'}
                            />
                            <Column
                                header="Empresa solicitante"
                                body={(rowData: Categoria) =>
                                    rowData.creadaPorEmpresaNombre
                                        ? `${rowData.creadaPorEmpresaNombre} (#${rowData.creadaPorEmpresaId})`
                                        : rowData.creadaPorEmpresaId
                                            ? `Empresa #${rowData.creadaPorEmpresaId}`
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
                                header="Acciones"
                                body={pendientesActionTemplate}
                                style={{ width: '160px' }}
                                sortable={false}
                            />
                        </DataTable>
                    </TabPanel>
                </TabView>
            </Card>

            {/* Modal de detalles */}
            <Dialog
                header="Detalles de la Categoría"
                visible={detailVisible}
                style={{ width: '500px' }}
                breakpoints={{ '960px': '90vw', '641px': '95vw' }}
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
                                    <strong>Aprobación:</strong>
                                    <div className="mt-1">
                                        <Tag
                                            value={etiquetaEstadoCategoria(selectedCategoria.estado)}
                                            severity={severidadEstadoCategoria(selectedCategoria.estado)}
                                        />
                                    </div>
                                </div>
                            )}

                            <div className="grid">
                                <div className="col-6">
                                    <strong>Estado:</strong>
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

            {/* Modal de rechazo */}
            <Dialog
                header="Rechazar solicitud de categoría"
                visible={rechazoVisible}
                style={{ width: '480px' }}
                breakpoints={{ '960px': '90vw', '641px': '95vw' }}
                modal
                onHide={() => {
                    setRechazoVisible(false);
                    setCategoriaARechazar(null);
                    setMotivoRechazo('');
                }}
                footer={
                    <div className="flex justify-content-end gap-2">
                        <Button
                            label="Cancelar"
                            icon="pi pi-times"
                            className="p-button-outlined"
                            type="button"
                            onClick={() => {
                                setRechazoVisible(false);
                                setCategoriaARechazar(null);
                                setMotivoRechazo('');
                            }}
                        />
                        <Button
                            label="Rechazar"
                            icon="pi pi-check"
                            className="p-button-danger"
                            onClick={confirmarRechazo}
                            disabled={categoriaARechazar !== null && procesandoId === categoriaARechazar.id}
                        />
                    </div>
                }
            >
                {categoriaARechazar && (
                    <div>
                        <p className="mt-0">
                            ¿Confirmas rechazar la categoría <strong>{categoriaARechazar.nombre}</strong>?
                        </p>
                        <label htmlFor="motivoRechazo" className="block font-medium mb-2">
                            Motivo de rechazo (opcional)
                        </label>
                        <InputTextarea
                            id="motivoRechazo"
                            value={motivoRechazo}
                            onChange={(e) => setMotivoRechazo(e.target.value)}
                            rows={3}
                            maxLength={MAX_MOTIVO_RECHAZO}
                            placeholder="Ej. Ya existe una categoría equivalente o nombre demasiado específico"
                            className="w-full"
                        />
                        <small className="text-600 block mt-1">
                            {motivoRechazo.length}/{MAX_MOTIVO_RECHAZO} caracteres
                        </small>
                    </div>
                )}
            </Dialog>
        </div>
    );
};

export default CategoriasPage;
