import React from 'react';
import { Campo, Selector, TituloSeccion, inputClase } from './CondicionesCreditoForm';

export interface DatosClienteForm {
    nombre: string;
    dni: string;
    telefono: string;
    correo: string;
    estado: 'ACTIVO' | 'INACTIVO';
}

interface DatosClienteFieldsProps {
    valores: DatosClienteForm;
    onChange: (valores: DatosClienteForm) => void;
}

export const DatosClienteFields: React.FC<DatosClienteFieldsProps> = ({ valores, onChange }) => {
    const set = <K extends keyof DatosClienteForm>(campo: K, valor: DatosClienteForm[K]) =>
        onChange({ ...valores, [campo]: valor });

    return (
        <div>
            <TituloSeccion>Datos generales</TituloSeccion>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-5">
                <Campo id="dc-nombre" label="Nombres y apellidos" ayuda="Nombre completo del titular del crédito.">
                    <input
                        id="dc-nombre"
                        type="text"
                        required
                        maxLength={200}
                        value={valores.nombre}
                        onChange={(e) => set('nombre', e.target.value)}
                        placeholder="María Quispe"
                        className={inputClase}
                    />
                </Campo>
                <Campo id="dc-dni" label="DNI" ayuda="Documento de 8 dígitos; no puede repetirse.">
                    <input
                        id="dc-dni"
                        readOnly
                        type="text"
                        inputMode="numeric"
                        required
                        maxLength={8}
                        value={valores.dni}
                        onChange={(e) => set('dni', e.target.value.replace(/\D/g, ''))}
                        placeholder="45892136"
                        className={inputClase}
                    />
                </Campo>
                <Campo id="dc-telefono" label="Teléfono" ayuda="Contacto para comunicaciones del negocio.">
                    <input
                        id="dc-telefono"
                        type="tel"
                        maxLength={15}
                        value={valores.telefono}
                        onChange={(e) => set('telefono', e.target.value)}
                        placeholder="987 654 321"
                        className={inputClase}
                    />
                </Campo>
                <Campo id="dc-estado" label="Estado" ayuda="Inactivo bloquea nuevas ventas, conserva deudas y pagos.">
                    <Selector
                        id="dc-estado"
                        value={valores.estado}
                        onChange={(e) => set('estado', e.target.value as DatosClienteForm['estado'])}
                    >
                        <option value="ACTIVO">Activo</option>
                        <option value="INACTIVO">Inactivo</option>
                    </Selector>
                </Campo>
            </div>
        </div>
    );
};