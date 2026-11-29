import { AyudaCampo } from '../../components/shared/AyudaCampo';
import React, { useEffect, useState } from 'react';
import { Info, UserPlus, Users, Eye, EyeOff } from 'lucide-react';
import { listarAdministradoresNegocio, registrarTienda } from '../../api/tiendas';
import { obtenerMensajeError } from '../../api/errores';
import type { AdministradorTiendaResponse, TiendaRegistradaResponse } from '../../types/tiendas';

interface RegistrarTiendaPageProps {
  onCancel: () => void;
  onRegisterSuccess: (nuevaTienda: TiendaRegistradaResponse) => void;
}

export const RegistrarTiendaPage: React.FC<RegistrarTiendaPageProps> = ({
  onCancel,
  onRegisterSuccess,
}) => {
  const [nombreComercial, setNombreComercial] = useState('');
  const [razonSocial, setRazonSocial] = useState('');
  const [giro, setGiro] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [correo, setCorreo] = useState('');
  const [documento, setDocumento] = useState('');

  const [adminNombre, setAdminNombre] = useState('');
  const [adminCorreo, setAdminCorreo] = useState('');
  const [adminContrasena, setAdminContrasena] = useState('');
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [adminTelefono, setAdminTelefono] = useState('');
  const [existente, setExistente] = useState(false);
  const [idAdministrador, setIdAdministrador] = useState('');
  const [lista, setLista] = useState<{ datos: AdministradorTiendaResponse[]; error: string } | null>(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (!existente) return;
    const controller = new AbortController();
    listarAdministradoresNegocio(controller.signal)
      .then(datos => { if (!controller.signal.aborted) setLista({ datos, error: '' }); })
      .catch((causa: unknown) => {
        if (!controller.signal.aborted) setLista({ datos: [], error: obtenerMensajeError(causa) });
      });
    return () => controller.abort();
  }, [existente, intento]);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setError(null);
    if (!nombreComercial.trim() || !razonSocial.trim() || !giro.trim() || !direccion.trim() || !/^\d{11}$/.test(documento.trim())) {
      setError('Completa los datos obligatorios de la tienda y su RUC de 11 dígitos.');
      return;
    }
    if (existente ? !lista?.datos.some(admin => admin.idUsuario === Number(idAdministrador))
      : !adminNombre.trim() || adminContrasena.length < 8 || !adminContrasena.trim() || new TextEncoder().encode(adminContrasena).length > 72) {
      setError(existente ? 'Selecciona un administrador del negocio existente.' : 'Completa los datos del administrador del negocio. La contraseña requiere 8 caracteres y un máximo de 72 bytes.');
      return;
    }
    setIsLoading(true);
    try {
      const nueva = await registrarTienda({
        nombreTienda: nombreComercial.trim(),
        razonSocial: razonSocial.trim(),
        documentoTienda: documento.trim(),
        giroDeNegocio: giro.trim(),
        direccion: direccion.trim(),
        telefonoTienda: telefono.trim() || null,
        correoTienda: correo.trim() || null,
        ...(existente ? { idAdministradorExistente: Number(idAdministrador) } : { administrador: {
          nombreUsuario: adminNombre.trim(),
          correoUsuario: adminCorreo.trim(),
          telefonoUsuario: adminTelefono.trim() || null,
          contrasena: adminContrasena,
        } }),
      });
      setAdminContrasena('');
      onRegisterSuccess(nueva);
    } catch (e) {
      setError(obtenerMensajeError(e).replace('documento indicado', 'RUC indicado'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-[18px]">
      <div>
        <h2 className="text-xl font-bold text-jades-ink tracking-tight">
          Registrar nueva tienda
        </h2>
        <p className="text-xs text-jades-muted mt-1">
          Registra un establecimiento y asigna a su administrador del negocio.
        </p>
      </div>

      <div className="mx-auto max-w-[1000px] bg-white rounded-[13px] border border-jades-line p-5 sm:p-6">
        <form onSubmit={handleSubmit} className="space-y-8">
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{error}</p>}
          <fieldset disabled={isLoading} className="space-y-8">
          {/* SECCIÓN 1: DATOS DE LA TIENDA */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-jades-muted mb-4">
              DATOS DE LA TIENDA
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <div className="mb-1 flex items-baseline gap-1"><label className="text-sm font-semibold text-slate-700" htmlFor="rt-nombre-comercial">Nombre comercial <span className="text-jades-primary">*</span></label><AyudaCampo etiqueta="Nombre comercial" texto="Nombre con el que se identifica el negocio." /></div>
                <input id="rt-nombre-comercial"
                  type="text"
                  required
                  maxLength={120}
                  value={nombreComercial}
                  onChange={(e) => setNombreComercial(e.target.value)}
                  placeholder="Bodega San Blas"
                  className="w-full px-4 py-3 text-sm text-jades-ink bg-white border border-jades-line rounded-xl focus:border-jades-primary focus:ring-1 focus:ring-jades-primary outline-none"
                />
              </div>

              <div>
                <div className="mb-1 flex items-baseline gap-1"><label className="text-sm font-semibold text-slate-700" htmlFor="rt-documento-del-negocio">RUC <span className="text-jades-primary">*</span></label><AyudaCampo etiqueta="RUC" texto="Registro Único de Contribuyentes del establecimiento (11 dígitos)." /></div>
                <input id="rt-documento-del-negocio"
                  type="text"
                  required maxLength={11} minLength={11} inputMode="numeric" pattern="[0-9]{11}"
                  value={documento}
                  onChange={(e) => setDocumento(e.target.value)}
                  placeholder="Ingresa el RUC"
                  className="w-full px-4 py-3 text-sm text-jades-ink bg-white border border-jades-line rounded-xl focus:border-jades-primary focus:ring-1 focus:ring-jades-primary outline-none"
                />
              </div>

              <div>
                <div className="mb-1 flex items-baseline gap-1"><label className="text-sm font-semibold text-slate-700" htmlFor="rt-razon-social-o-responsable">Razón social o responsable <span className="text-jades-primary">*</span></label><AyudaCampo etiqueta="Razón social o responsable" texto="Responsable legal o razón social." /></div>
                <input id="rt-razon-social-o-responsable"
                  type="text"
                  required
                  maxLength={150}
                  value={razonSocial}
                  onChange={(e) => setRazonSocial(e.target.value)}
                  placeholder="Luis Alvarez"
                  className="w-full px-4 py-3 text-sm text-jades-ink bg-white border border-jades-line rounded-xl focus:border-jades-primary focus:ring-1 focus:ring-jades-primary outline-none"
                />
              </div>

              <div>
                <div className="mb-1 flex items-baseline gap-1"><label className="text-sm font-semibold text-slate-700" htmlFor="rt-tipo-giro-del-negocio">Giro de negocio <span className="text-jades-primary">*</span></label><AyudaCampo etiqueta="Giro de negocio" texto="Actividad principal del establecimiento. Por ejemplo: bodega, librería o ferretería." /></div>
                <input id="rt-tipo-giro-del-negocio" type="text" required maxLength={50} value={giro} onChange={e => setGiro(e.target.value)} placeholder="Ej. Bodega" className="w-full px-4 py-3 text-sm text-jades-ink bg-white border border-jades-line rounded-xl focus:border-jades-primary outline-none" />
              </div>

              <div>
                <div className="mb-1 flex items-baseline gap-1"><label className="text-sm font-semibold text-slate-700" htmlFor="rt-direccion">Dirección <span className="text-jades-primary">*</span></label><AyudaCampo etiqueta="Dirección" texto="Ubicación del establecimiento." /></div>
                <input id="rt-direccion"
                  type="text"
                  required maxLength={200}
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                  placeholder="Cusco, Perú"
                  className="w-full px-4 py-3 text-sm text-jades-ink bg-white border border-jades-line rounded-xl focus:border-jades-primary focus:ring-1 focus:ring-jades-primary outline-none"
                />
              </div>

              <div>
                <div className="mb-1 flex items-baseline gap-1"><label className="text-sm font-semibold text-slate-700" htmlFor="rt-telefono">Teléfono del negocio</label><AyudaCampo etiqueta="Teléfono del negocio" texto="Número de contacto de la tienda." /></div>
                <input id="rt-telefono"
                  type="text"
                  maxLength={15}
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  placeholder="987 654 321"
                  className="w-full px-4 py-3 text-sm text-jades-ink bg-white border border-jades-line rounded-xl focus:border-jades-primary focus:ring-1 focus:ring-jades-primary outline-none"
                />
              </div>

              <div>
                <div className="mb-1 flex items-baseline gap-1"><label className="text-sm font-semibold text-slate-700" htmlFor="rt-correo">Correo del negocio</label><AyudaCampo etiqueta="Correo del negocio" texto="Correo de contacto del negocio." /></div>
                <input id="rt-correo"
                  type="email"
                  maxLength={150}
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  placeholder="contacto@ejemplo.com"
                  className="w-full px-4 py-3 text-sm text-jades-ink bg-white border border-jades-line rounded-xl focus:border-jades-primary focus:ring-1 focus:ring-jades-primary outline-none"
                />
              </div>
            </div>
          </div>

          {/* SECCIÓN 2: ADMINISTRADOR DEL NEGOCIO */}
          <div className="pt-6 border-t border-jades-line">
            <p className="text-[11px] font-bold uppercase tracking-wider text-jades-muted mb-4">
              ADMINISTRADOR DEL NEGOCIO
            </p>

            <div role="group" aria-label="Cuenta del administrador del negocio" className="mb-5 grid gap-3 sm:grid-cols-2">
              {[{ valor: false, titulo: 'Crear administrador del negocio', detalle: 'Registrar una nueva cuenta.', Icono: UserPlus }, { valor: true, titulo: 'Asignar administrador del negocio existente', detalle: 'Usar una cuenta activa de JADES.', Icono: Users }].map(({ valor, titulo, detalle, Icono }) => (
                <label key={String(valor)} className={'flex cursor-pointer items-start gap-3 rounded-xl border p-3 ' + (existente === valor ? 'border-jades-primary bg-jades-soft' : 'border-jades-line bg-white')}>
                  <input type="radio" name="tipoAdmin" checked={existente === valor} onChange={() => { if (valor) setLista(null); setExistente(valor); }} className="mt-1 accent-jades-primary" />
                  <Icono aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-jades-primary" />
                  <span><span className="block text-sm font-semibold text-jades-ink">{titulo}</span><span className="mt-1 block text-xs text-jades-muted">{detalle}</span></span>
                </label>
              ))}
            </div>
            {existente ? (
              <div className="grid max-w-md gap-2 text-sm font-medium">
                <div className="flex items-baseline gap-1"><label htmlFor="rt-admin-existente">Administrador del negocio <span className="text-jades-primary">*</span></label><AyudaCampo etiqueta="Administrador del negocio" texto="Selecciona un administrador del negocio activo que ya tenga una cuenta en JADES." /></div>
                <select id="rt-admin-existente" required disabled={!lista || !!lista.error} value={idAdministrador} onChange={e => setIdAdministrador(e.target.value)} className="min-h-11 rounded-lg border border-jades-line bg-white px-3">
                  <option value="">{lista ? 'Selecciona un administrador del negocio' : 'Cargando administradores…'}</option>
                  {lista?.datos.map(admin => <option value={admin.idUsuario} key={admin.idUsuario}>{admin.nombreUsuario} · {admin.correoUsuario}</option>)}
                </select>
                {lista?.error && <span role="alert" className="text-red-700">{lista.error} <button type="button" className="font-semibold underline" onClick={() => { setLista(null); setIntento(n => n + 1); }}>Reintentar</button></span>}
                {lista && !lista.error && !lista.datos.length && <span>No hay administradores del negocio activos disponibles.</span>}
              </div>
            ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <div className="mb-1 flex items-baseline gap-1"><label className="text-sm font-semibold text-slate-700" htmlFor="rt-nombre-completo">Nombre completo <span className="text-jades-primary">*</span></label><AyudaCampo etiqueta="Nombre completo" texto="Persona que administrará esta tienda." /></div>
                <input id="rt-nombre-completo"
                  type="text"
                  required
                  maxLength={200}
                  value={adminNombre}
                  onChange={(e) => setAdminNombre(e.target.value)}
                  placeholder="Luis Alvarez"
                  className="w-full px-4 py-3 text-sm text-jades-ink bg-white border border-jades-line rounded-xl focus:border-jades-primary focus:ring-1 focus:ring-jades-primary outline-none"
                />
              </div>

              <div>
                <div className="mb-1 flex items-baseline gap-1"><label className="text-sm font-semibold text-slate-700" htmlFor="rt-correo-de-acceso">Correo de acceso <span className="text-jades-primary">*</span></label><AyudaCampo etiqueta="Correo de acceso" texto="Usuario asignado a esta tienda." /></div>
                <input id="rt-correo-de-acceso"
                  type="email"
                  required
                  maxLength={150}
                  value={adminCorreo}
                  onChange={(e) => setAdminCorreo(e.target.value)}
                  placeholder="luis@ejemplo.com"
                  className="w-full px-4 py-3 text-sm text-jades-ink bg-white border border-jades-line rounded-xl focus:border-jades-primary focus:ring-1 focus:ring-jades-primary outline-none"
                />
              </div>

              <div>
                <div className="mb-1 flex items-baseline gap-1"><label className="text-sm font-semibold text-slate-700" htmlFor="rt-contrasena-inicial">Contraseña inicial <span className="text-jades-primary">*</span></label><AyudaCampo etiqueta="Contraseña inicial" texto="Mínimo 8 caracteres; máximo 72 bytes." /></div>
                <div className="relative">
                <input id="rt-contrasena-inicial"
                  type={mostrarContrasena ? "text" : "password"}
                  required
                  minLength={8} maxLength={72} autoComplete="new-password"
                  value={adminContrasena}
                  onChange={(e) => setAdminContrasena(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
                  className="w-full pl-4 pr-12 py-3 text-sm text-jades-ink bg-white border border-jades-line rounded-xl focus:border-jades-primary focus:ring-1 focus:ring-jades-primary outline-none"
                />
                <button type="button" onClick={() => setMostrarContrasena(v => !v)} aria-label={mostrarContrasena ? 'Ocultar contraseña' : 'Mostrar contraseña'} className="absolute right-3 top-1/2 -translate-y-1/2 text-jades-muted">
                  {mostrarContrasena ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                </button>
                </div>
                <p className="mt-1 text-xs text-jades-muted">Mínimo 8 caracteres. Utiliza una contraseña difícil de adivinar.</p>
              </div>

              <div>
                <div className="mb-1 flex items-baseline gap-1"><label className="text-sm font-semibold text-slate-700" htmlFor="rt-telefono-del-administrador">Teléfono del administrador del negocio</label><AyudaCampo etiqueta="Teléfono del administrador del negocio" texto="Contacto del responsable de la cuenta." /></div>
                <input id="rt-telefono-del-administrador"
                  type="text"
                  maxLength={15}
                  value={adminTelefono}
                  onChange={(e) => setAdminTelefono(e.target.value)}
                  placeholder="987 654 321"
                  className="w-full px-4 py-3 text-sm text-jades-ink bg-white border border-jades-line rounded-xl focus:border-jades-primary focus:ring-1 focus:ring-jades-primary outline-none"
                />
              </div>
            </div>
            )}
          </div>

          {/* Banner de Info */}
          <div className="bg-emerald-50/70 border border-emerald-200/60 rounded-xl p-4 flex items-center space-x-3 text-emerald-800">
            <Info className="w-5 h-5 text-jades-primary shrink-0" />
            <p className="text-xs font-medium">
              {existente ? 'La tienda se registrará activa y se vinculará a la cuenta seleccionada.' : 'La tienda se registrará activa. Entrega las credenciales iniciales únicamente al administrador del negocio asignado.'}
            </p>
          </div>

          </fieldset>
          {/* Footer de Acciones */}
          <div className="pt-4 border-t border-jades-line flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onCancel}
              disabled={isLoading}
              className="px-6 py-2.5 border border-jades-line text-slate-700 hover:bg-jades-subtle text-xs font-semibold rounded-xl transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-6 py-2.5 bg-jades-primary hover:bg-jades-hover active:bg-jades-active disabled:opacity-50 text-white text-xs font-semibold rounded-xl shadow-xs transition cursor-pointer"
            >
              {isLoading ? 'Registrando...' : 'Registrar tienda'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
