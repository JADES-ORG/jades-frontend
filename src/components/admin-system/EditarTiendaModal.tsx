import { ModalShell, cuerpoModal } from '../store-admin/ModalShell';
import { AyudaCampo } from '../shared/AyudaCampo';
import { ConfirmarEstado } from '../shared/ConfirmarEstado';
import React, { useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import { actualizarTienda, consultarTienda, desactivarTienda, reactivarTienda } from '../../api/tiendas';
import { obtenerMensajeError } from '../../api/errores';
import type { ActualizarTiendaRequest, TiendaDetalleResponse } from '../../types/tiendas';

interface EditarTiendaModalProps {
  isOpen: boolean;
  tienda: TiendaDetalleResponse;
  onClose: () => void;
  onSave: (tiendaActualizada: TiendaDetalleResponse, mensaje: string) => void;
}

function datosFormulario(t: TiendaDetalleResponse): ActualizarTiendaRequest {
  return {
    nombreTienda: t.nombreTienda, razonSocial: t.razonSocial, documentoTienda: t.documentoTienda,
    giroDeNegocio: t.giroDeNegocio, direccion: t.direccion, telefonoTienda: t.telefonoTienda, correoTienda: t.correoTienda,
  };
}

export const EditarTiendaModal: React.FC<EditarTiendaModalProps> = ({ isOpen, tienda, onClose, onSave }) => {
  const [detalle, setDetalle] = useState(tienda);
  const [formulario, setFormulario] = useState(() => datosFormulario(tienda));
  const [cargando, setCargando] = useState(true);
  const [confirmar, setConfirmar] = useState(false);
  const [estado, setEstado] = useState(tienda.estadoTienda);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);
  const [consultado, setConsultado] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setCargando(true);
    setConsultado(false);
    setError(null);
    consultarTienda(tienda.idTienda, controller.signal).then(data => {
      if (controller.signal.aborted) return;
      setDetalle(data);
      setFormulario(datosFormulario(data));
      setEstado(data.estadoTienda);
      setConsultado(true);
    }).catch(e => {
      if (!controller.signal.aborted) setError(obtenerMensajeError(e));
    }).finally(() => {
      if (!controller.signal.aborted) setCargando(false);
    });
    return () => controller.abort();
  }, [tienda.idTienda, recarga]);

  if (!isOpen) return null;
  const activa = detalle.estadoTienda === 'ACTIVO';
  const bloqueado = guardando || cargando || !consultado;
  const cambiar = (campo: keyof ActualizarTiendaRequest, valor: string) => setFormulario(prev => ({ ...prev, [campo]: valor }));
  const estadoModificado = estado !== detalle.estadoTienda;
  const datosValidos = () => {
    if (!formulario.nombreTienda.trim() || !formulario.razonSocial.trim() || !formulario.giroDeNegocio.trim() ||
        !formulario.direccion.trim() || !/^\d{11}$/.test(formulario.documentoTienda.trim())) {
      setError('Completa los datos obligatorios y el RUC de 11 dígitos.');
      return false;
    }
    return true;
  };

  const guardar = async () => {
    if (bloqueado || (!activa && !estadoModificado)) return;
    setError(null);
    setGuardando(true);
    let actualizada = detalle;
    let datosGuardados = false;
    try {
      if (activa) {
        const solicitud = {
          nombreTienda: formulario.nombreTienda.trim(), razonSocial: formulario.razonSocial.trim(),
          documentoTienda: formulario.documentoTienda.trim(), giroDeNegocio: formulario.giroDeNegocio.trim(),
          direccion: formulario.direccion.trim(), telefonoTienda: formulario.telefonoTienda?.trim() || null,
          correoTienda: formulario.correoTienda?.trim() || null,
        };
        const anteriores = datosFormulario(detalle);
        if (Object.keys(solicitud).some(k => solicitud[k as keyof ActualizarTiendaRequest] !== anteriores[k as keyof ActualizarTiendaRequest])) {
          actualizada = await actualizarTienda(detalle.idTienda, solicitud);
          datosGuardados = true;
          setDetalle(actualizada);
          setFormulario(datosFormulario(actualizada));
        }
      }
      if (estadoModificado) {
        const resultado = estado === 'INACTIVO' ? await desactivarTienda(detalle.idTienda) : await reactivarTienda(detalle.idTienda);
        actualizada = { ...actualizada, estadoTienda: resultado.estadoTienda };
      }
      onSave(actualizada, estadoModificado ? (estado === 'INACTIVO' ? 'Tienda desactivada correctamente.' : 'Tienda reactivada correctamente.') : 'Datos de la tienda actualizados correctamente.');
      onClose();
    } catch (e) {
      const mensaje = obtenerMensajeError(e).replace('documento indicado', 'RUC indicado');
      if (datosGuardados) onSave(actualizada, 'Datos de la tienda actualizados correctamente.');
      setError(datosGuardados ? 'Los datos se guardaron, pero no se pudo cambiar el estado. ' + mensaje : mensaje);
    } finally {
      setGuardando(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (bloqueado || (!activa && !estadoModificado)) return;
    setError(null);
    if (activa && !datosValidos()) return;
    if (estadoModificado) setConfirmar(true);
    else void guardar();
  };

  const campos: { campo: keyof ActualizarTiendaRequest; etiqueta: string; ayuda: string; max: number; required?: boolean; tipo?: string }[] = [
    { campo: 'nombreTienda', etiqueta: 'Nombre comercial', ayuda: 'Nombre con el que se identifica el negocio.', max: 120, required: true },
    { campo: 'razonSocial', etiqueta: 'Razón social o responsable', ayuda: 'Nombre legal del negocio o de su responsable.', max: 150, required: true },
    { campo: 'giroDeNegocio', etiqueta: 'Tipo / giro del negocio', ayuda: 'Actividad principal del establecimiento.', max: 50, required: true },
    { campo: 'telefonoTienda', etiqueta: 'Teléfono', ayuda: 'Número de contacto de la tienda.', max: 15 },
    { campo: 'direccion', etiqueta: 'Dirección', ayuda: 'Ubicación del establecimiento.', max: 200, required: true },
    { campo: 'correoTienda', etiqueta: 'Correo del negocio', ayuda: 'Correo de contacto del establecimiento.', max: 150, tipo: 'email' },
    { campo: 'documentoTienda', etiqueta: 'RUC', ayuda: 'Ingresa los 11 dígitos del RUC del establecimiento.', max: 11, required: true },
  ];

  if (confirmar) return <ConfirmarEstado titulo={activa ? 'Desactivar tienda' : 'Reactivar tienda'}
    descripcion={activa ? `${detalle.nombreTienda} seguirá disponible para consultas y cobros pendientes.` : `${detalle.nombreTienda} volverá a permitir nuevas ventas y modificaciones.`}
    accion={activa ? 'Desactivar' : 'Reactivar'} guardando={guardando} error={error}
    onCancelar={() => { setError(null); setConfirmar(false); }} onConfirmar={() => void guardar()} />;

  return (
    <ModalShell titulo="Editar tienda" descripcion="Datos generales, administradores asignados y estado." onClose={onClose} bloqueado={guardando} ancho="normal">
      <form onSubmit={handleSubmit} className={cuerpoModal}>
          {cargando && <p role="status" className="text-xs text-jades-muted">Consultando tienda...</p>}
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{error} {!consultado && <button type="button" onClick={() => setRecarga(n => n + 1)} className="underline font-semibold">Reintentar</button>}</p>}
          <fieldset disabled={bloqueado || !activa} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {campos.map(({ campo, etiqueta, ayuda, max, required, tipo }) => (
              <div key={campo}>
                <div className="flex items-baseline gap-1"><label htmlFor={campo} className="text-sm font-semibold">{etiqueta}</label><AyudaCampo etiqueta={etiqueta} texto={ayuda} /></div>
                <input id={campo} type={tipo || 'text'} required={required} maxLength={max} pattern={campo === 'documentoTienda' ? '[0-9]{11}' : undefined} inputMode={campo === 'documentoTienda' ? 'numeric' : undefined}
                  value={formulario[campo] ?? ''} onChange={e => cambiar(campo, e.target.value)} className="mt-1 w-full px-3.5 min-h-11 py-2 text-sm bg-white border border-jades-line rounded-xl focus:border-jades-primary outline-none disabled:bg-jades-subtle disabled:text-jades-muted" />
              </div>
            ))}
          </fieldset>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="flex items-baseline gap-1"><label htmlFor="estadoTienda" className="text-sm font-semibold">Estado actual</label><AyudaCampo etiqueta="Estado actual" texto="Cambia el estado y guarda para confirmar. Inactivo impide nuevas ventas y modificaciones, pero conserva las consultas y cobranzas."/></div>
              <select id="estadoTienda" value={estado} disabled={bloqueado} onChange={e => setEstado(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-jades-line bg-white px-3.5 py-2 text-sm text-jades-ink outline-none focus:border-jades-primary disabled:bg-jades-subtle disabled:text-jades-muted">
                <option value="ACTIVO">Activo</option>
                <option value="INACTIVO">Inactivo</option>
              </select>
            </div>
          </div>
          <div className="border-t border-jades-line pt-4 space-y-3">
            <h4 className="text-[11px] font-bold uppercase text-jades-muted">Administradores asignados</h4>
            {detalle.administradores.length ? detalle.administradores.map(a => (
              <div key={a.idUsuario} className="rounded-xl border border-jades-line p-3 text-xs">
                <p className="font-semibold text-jades-ink">{a.nombreUsuario} · {a.activo ? 'Activo' : 'Inactivo'}</p>
                <p className="text-jades-muted">{a.correoUsuario} · {a.telefonoUsuario || 'Sin teléfono'}</p>
              </div>
            )) : <p className="text-xs text-jades-muted">No hay administradores vinculados.</p>}
            <p className="text-xs text-jades-muted">Las credenciales y los datos de los administradores no se modifican desde este formulario.</p>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex gap-3 text-emerald-800">
            <Info className="w-5 h-5 shrink-0" />
            <p className="text-xs">{activa ? 'Al desactivar se impiden nuevas ventas y modificaciones, pero se conservan las consultas y cobranzas.' : 'Los administradores asignados pueden consultar y cobrar deudas existentes. Reactiva la tienda para editar sus datos.'}</p>
          </div>
          <div className="pt-4 border-t border-jades-line flex flex-wrap justify-end gap-3">
            <button type="button" disabled={guardando} onClick={onClose} className="min-h-11 px-5 py-2 border border-jades-line rounded-xl text-sm font-semibold">Cancelar</button>
            <button type="submit" disabled={bloqueado || (!activa && !estadoModificado)} className="min-h-11 px-5 py-2 rounded-xl text-white bg-jades-primary text-xs font-semibold disabled:opacity-50">{guardando ? 'Guardando...' : 'Guardar cambios'}</button>
          </div>
        </form>
    </ModalShell>
  );
};
