'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Card } from 'primereact/card';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';
import { InputSwitch } from 'primereact/inputswitch';
import { Toast } from 'primereact/toast';
import { ProgressSpinner } from 'primereact/progressspinner';
import { Divider } from 'primereact/divider';
import { Message } from 'primereact/message';
import categoriasEmpresasService, { CategoriaRequest } from '../../../../../services/categoriasEmpresasService';
import authService from '../../../../../services/authService';
import {
    MAX_SOLICITUDES_PENDIENTES,
    contarSolicitudesPendientes
} from '../../../../../services/categoriaAprobacion';

const CrearCategoriaPage: React.FC = () => {
    const router = useRouter();
    const toast = useRef<Toast>(null);
    const [isAdmin, setIsAdmin] = useState(false);
    const [isEmprendedor, setIsEmprendedor] = useState(false);
    const [authChecked, setAuthChecked] = useState(false);
    const [pendientesCount, setPendientesCount] = useState(0);

    useEffect(() => {
        const admin = authService.isAdmin();
        const emp = authService.hasRole('ROLE_EMP') && !admin;
        setIsAdmin(admin);
        setIsEmprendedor(emp);
        setAuthChecked(true);

        if (!admin && !emp) {
            router.replace('/emprendedor/categorias');
            return;
        }

        if (emp) {
            categoriasEmpresasService.obtenerMisSolicitudesCategorias().then((res) => {
                if (res.success && res.data) {
                    setPendientesCount(contarSolicitudesPendientes(res.data));
                }
            });
        }
    }, [router]);

    const [formData, setFormData] = useState<CategoriaRequest>({
        nombre: '',
        descripcion: '',
        activo: true
    });

    const [errors, setErrors] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(false);

    const validateForm = (): boolean => {
        const newErrors: Record<string, string> = {};

        if (!formData.nombre.trim()) {
            newErrors.nombre = 'El nombre es obligatorio';
        } else if (formData.nombre.trim().length < 3) {
            newErrors.nombre = 'El nombre debe tener al menos 3 caracteres';
        } else if (formData.nombre.trim().length > 100) {
            newErrors.nombre = 'El nombre no puede exceder 100 caracteres';
        }

        if (formData.descripcion && formData.descripcion.length > 250) {
            newErrors.descripcion = 'La descripción no puede exceder 250 caracteres';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleInputChange = (field: keyof CategoriaRequest, value: any) => {
        setFormData(prev => ({
            ...prev,
            [field]: value
        }));

        if (errors[field]) {
            setErrors(prev => ({
                ...prev,
                [field]: ''
            }));
        }
    };

    const limiteAlcanzado = isEmprendedor && pendientesCount >= MAX_SOLICITUDES_PENDIENTES;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (limiteAlcanzado) {
            toast.current?.show({
                severity: 'warn',
                summary: 'Límite alcanzado',
                detail: `Ya tienes ${MAX_SOLICITUDES_PENDIENTES} solicitudes pendientes de aprobación.`,
                life: 4000
            });
            return;
        }

        if (!validateForm()) {
            toast.current?.show({
                severity: 'warn',
                summary: 'Formulario Incompleto',
                detail: 'Por favor corrige los errores en el formulario',
                life: 3000
            });
            return;
        }

        setLoading(true);
        try {
            const response = isAdmin
                ? await categoriasEmpresasService.crearCategoria(formData)
                : await categoriasEmpresasService.solicitarCategoria({
                    nombre: formData.nombre,
                    descripcion: formData.descripcion
                });

            if (response.success) {
                toast.current?.show({
                    severity: 'success',
                    summary: isAdmin ? 'Éxito' : 'Solicitud enviada',
                    detail: isAdmin
                        ? 'Categoría creada exitosamente'
                        : 'Tu categoría quedó en estado PENDIENTE de aprobación por el administrador',
                    life: 3000
                });

                setTimeout(() => {
                    router.push('/emprendedor/categorias');
                }, 1500);
            } else {
                toast.current?.show({
                    severity: 'error',
                    summary: 'Error',
                    detail: response.message || 'Error al registrar la categoría',
                    life: 4000
                });
            }
        } catch (error) {
            console.error('❌ Error registrando categoría:', error);
            toast.current?.show({
                severity: 'error',
                summary: 'Error',
                detail: 'Error de conexión con el servidor',
                life: 3000
            });
        } finally {
            setLoading(false);
        }
    };

    const handleCancel = () => {
        router.push('/emprendedor/categorias');
    };

    if (!authChecked || (!isAdmin && !isEmprendedor)) {
        return null;
    }

    return (
        <div className="crear-categoria">
            <Toast ref={toast} />

            {/* Header */}
            <div className="mb-4">
                <div className="flex align-items-center gap-2 mb-2">
                    <Button
                        icon="pi pi-arrow-left"
                        className="p-button-text p-button-rounded"
                        onClick={handleCancel}
                        tooltip="Volver al listado"
                    />
                    <h1 className="text-3xl font-bold text-900 m-0">
                        <i className="pi pi-plus text-primary mr-3"></i>
                        {isAdmin ? 'Nueva Categoría' : 'Solicitar Categoría'}
                    </h1>
                </div>
                <p className="text-600 text-lg ml-6">
                    {isAdmin
                        ? 'Crea una nueva categoría aprobada para organizar los productos'
                        : 'Propón una nueva categoría para que el administrador la revise y publique en el catálogo'}
                </p>
            </div>

            {isEmprendedor && (
                <Message
                    severity={limiteAlcanzado ? 'warn' : 'info'}
                    className="mb-4 w-full"
                    text={
                        limiteAlcanzado
                            ? `Alcanzaste el máximo de ${MAX_SOLICITUDES_PENDIENTES} solicitudes pendientes simultáneas (${pendientesCount}/${MAX_SOLICITUDES_PENDIENTES}).`
                            : `Quedará pendiente de revisión del administrador antes de aparecer en el catálogo público. Solicitudes pendientes actuales: ${pendientesCount}/${MAX_SOLICITUDES_PENDIENTES}.`
                    }
                />
            )}

            {/* Formulario */}
            <div className="grid">
                <div className="col-12 lg:col-8">
                    <Card>
                        <form onSubmit={handleSubmit}>
                            <div className="grid">
                                {/* Nombre */}
                                <div className="col-12">
                                    <label htmlFor="nombre" className="block text-900 font-medium mb-2">
                                        Nombre <span className="text-red-500">*</span>
                                    </label>
                                    <InputText
                                        id="nombre"
                                        value={formData.nombre}
                                        onChange={(e) => handleInputChange('nombre', e.target.value)}
                                        placeholder="Ingresa el nombre de la categoría"
                                        className={`w-full ${errors.nombre ? 'p-invalid' : ''}`}
                                        maxLength={100}
                                        disabled={limiteAlcanzado}
                                    />
                                    {errors.nombre && (
                                        <small className="p-error block mt-1">{errors.nombre}</small>
                                    )}
                                    <small className="text-600 block mt-1">
                                        {formData.nombre.length}/100 caracteres
                                    </small>
                                </div>

                                {/* Descripción */}
                                <div className="col-12">
                                    <label htmlFor="descripcion" className="block text-900 font-medium mb-2">
                                        Descripción
                                    </label>
                                    <InputTextarea
                                        id="descripcion"
                                        value={formData.descripcion || ''}
                                        onChange={(e) => handleInputChange('descripcion', e.target.value)}
                                        placeholder="Descripción opcional de la categoría"
                                        className={`w-full ${errors.descripcion ? 'p-invalid' : ''}`}
                                        rows={4}
                                        maxLength={250}
                                        disabled={limiteAlcanzado}
                                    />
                                    {errors.descripcion && (
                                        <small className="p-error block mt-1">{errors.descripcion}</small>
                                    )}
                                    <small className="text-600 block mt-1">
                                        {(formData.descripcion || '').length}/250 caracteres
                                    </small>
                                </div>

                                {/* Estado visible solo para administrador */}
                                {isAdmin && (
                                    <div className="col-12">
                                        <label htmlFor="activo" className="block text-900 font-medium mb-2">
                                            Estado
                                        </label>
                                        <div className="flex align-items-center gap-2">
                                            <InputSwitch
                                                id="activo"
                                                checked={formData.activo || false}
                                                onChange={(e) => handleInputChange('activo', e.value)}
                                            />
                                            <span className="text-600">
                                                {formData.activo ? 'Activo' : 'Inactivo'}
                                            </span>
                                        </div>
                                        <small className="text-600 block mt-1">
                                            Las categorías inactivas no se mostrarán en la tienda
                                        </small>
                                    </div>
                                )}
                            </div>

                            <Divider />

                            {/* Botones */}
                            <div className="flex justify-content-end gap-2">
                                <Button
                                    label="Cancelar"
                                    icon="pi pi-times"
                                    className="p-button-outlined"
                                    onClick={handleCancel}
                                    type="button"
                                    disabled={loading}
                                />
                                <Button
                                    label={
                                        loading
                                            ? isAdmin
                                                ? 'Creando...'
                                                : 'Enviando...'
                                            : isAdmin
                                                ? 'Crear Categoría'
                                                : 'Solicitar Categoría'
                                    }
                                    icon={loading ? undefined : 'pi pi-check'}
                                    className="p-button-success"
                                    type="submit"
                                    disabled={loading || limiteAlcanzado}
                                >
                                    {loading && <ProgressSpinner style={{ width: '20px', height: '20px' }} className="mr-2" />}
                                </Button>
                            </div>
                        </form>
                    </Card>
                </div>

                {/* Panel de ayuda */}
                <div className="col-12 lg:col-4">
                    <Card className="bg-primary-50 border-primary-200">
                        <div className="text-center">
                            <i className="pi pi-info-circle text-primary text-4xl mb-3"></i>
                            <h3 className="text-primary font-bold mb-3">Información</h3>
                            <div className="text-left">
                                <div className="mb-3">
                                    <strong className="text-primary">Nombre único:</strong>
                                    <p className="text-600 mt-1 mb-0">
                                        Debe ser descriptivo y no duplicar categorías existentes (tildes y mayúsculas se normalizan). Ejemplo: &quot;Artesanías&quot;, &quot;Lácteos&quot;.
                                    </p>
                                </div>
                                <div className="mb-3">
                                    <strong className="text-primary">Descripción:</strong>
                                    <p className="text-600 mt-1 mb-0">
                                        Ayuda al administrador y a los clientes a entender qué productos agrupa.
                                    </p>
                                </div>
                                <div>
                                    <strong className="text-primary">Flujo de aprobación:</strong>
                                    <p className="text-600 mt-1 mb-0">
                                        {isAdmin
                                            ? 'Las categorías creadas por administración se aprueban inmediatamente.'
                                            : 'Al enviarla quedará pendiente hasta que el administrador la apruebe para el catálogo público.'}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </Card>
                </div>
            </div>
        </div>
    );
};

export default CrearCategoriaPage;
