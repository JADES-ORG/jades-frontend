import { useState, type FormEvent } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { AuthLayout } from '../../layouts/AuthLayout';
import { registrarCuentaCliente } from '../../api/autenticacion';
import { obtenerMensajeError } from '../../api/errores';
import { AyudaCampo } from '../../components/shared/AyudaCampo';

const campo = 'w-full px-4 py-2.5 text-sm text-jades-ink bg-white border border-jades-line rounded-[10px] focus:border-jades-primary focus:ring-2 focus:ring-jades-primary/20 outline-none';
const principal = 'w-full min-h-11 rounded-lg bg-jades-primary px-4 py-3 text-sm font-semibold text-white hover:bg-jades-hover disabled:opacity-50';

export function RegisterClientPage({ onBackToLogin }: { onBackToLogin: () => void }) {
  const [nombre, setNombre] = useState('');
  const [dni, setDni] = useState('');
  const [telefono, setTelefono] = useState('');
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [registrado, setRegistrado] = useState(false);

  const registrar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (guardando) return;
    setError('');
    if (!nombre.trim() || !/^[0-9]{8}$/.test(dni)) {
      setError('Ingresa tu nombre completo y un DNI de 8 dígitos.');
      return;
    }
    if (telefono && !/^[+0-9() -]{1,15}$/.test(telefono)) {
      setError('Ingresa un número de teléfono válido.');
      return;
    }
    if (contrasena.trim().length < 8 || new TextEncoder().encode(contrasena).length > 72) {
      setError('La contraseña debe tener al menos 8 caracteres y como máximo 72 bytes.');
      return;
    }
    if (contrasena !== confirmacion) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    setGuardando(true);
    try {
      await registrarCuentaCliente({ nombre: nombre.trim(), dni, telefono: telefono.trim() || null, correo: correo.trim().toLowerCase(), contrasena });
      setContrasena('');
      setConfirmacion('');
      setRegistrado(true);
    } catch (causa) {
      setError(obtenerMensajeError(causa));
    } finally {
      setGuardando(false);
    }
  };

  return <AuthLayout>
    <div className="rounded-[18px] border border-jades-line bg-white p-6 sm:p-8">
      {registrado ? <div className="space-y-4 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-jades-soft text-jades-primary"><CheckCircle2 size={28}/></span>
        <h1 className="text-2xl font-bold text-jades-ink">Cuenta creada</h1>
        <p className="text-sm text-jades-muted">Ya puedes iniciar sesión. Comparte tu correo registrado con el administrador del negocio para que te vincule a su establecimiento.</p>
        <button type="button" className={principal} onClick={onBackToLogin}>Iniciar sesión</button>
      </div> : <>
        <h1 className="text-2xl font-bold text-jades-ink">Crea tu cuenta</h1>
        <p className="mt-2 text-sm text-jades-muted">Consulta tus créditos de diferentes establecimientos con una sola cuenta personal.</p>
        {error && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</p>}
        <form onSubmit={registrar} className="mt-5 space-y-3">
          <div>
            <div className="flex items-center gap-1"><label htmlFor="registro-nombre" className="text-sm font-semibold">Nombres y apellidos</label><AyudaCampo etiqueta="el nombre" texto="Escribe tu nombre completo tal como figura en tu documento."/></div>
            <input id="registro-nombre" required maxLength={200} autoComplete="name" value={nombre} onChange={e => setNombre(e.target.value)} className={campo} placeholder="María Quispe"/>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="flex items-center gap-1"><label htmlFor="registro-dni" className="text-sm font-semibold">DNI</label><AyudaCampo etiqueta="el DNI" texto="Documento de 8 dígitos. Solo se permite una cuenta por DNI."/></div>
              <input id="registro-dni" required inputMode="numeric" pattern="[0-9]{8}" maxLength={8} value={dni} onChange={e => setDni(e.target.value.replace(/[^0-9]/g, ''))} className={campo} placeholder="45892136"/>
            </div>
            <div>
              <div className="flex items-center gap-1"><label htmlFor="registro-telefono" className="text-sm font-semibold">Teléfono</label><AyudaCampo etiqueta="el teléfono" texto="Número de contacto opcional."/></div>
              <input id="registro-telefono" type="tel" autoComplete="tel" maxLength={15} value={telefono} onChange={e => setTelefono(e.target.value)} className={campo} placeholder="987654321"/>
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1"><label htmlFor="registro-correo" className="text-sm font-semibold">Correo electrónico</label><AyudaCampo etiqueta="el correo" texto="Usarás este correo para iniciar sesión y vincularte a cada negocio."/></div>
            <input id="registro-correo" type="email" required maxLength={150} autoComplete="email" value={correo} onChange={e => setCorreo(e.target.value)} className={campo} placeholder="maria@ejemplo.com"/>
          </div>
          <div>
            <div className="flex items-center gap-1"><label htmlFor="registro-clave" className="text-sm font-semibold">Contraseña</label><AyudaCampo etiqueta="la contraseña" texto="Utiliza al menos 8 caracteres y no compartas tu contraseña con el negocio."/></div>
            <input id="registro-clave" type="password" required minLength={8} maxLength={72} autoComplete="new-password" value={contrasena} onChange={e => setContrasena(e.target.value)} className={campo}/>
          </div>
          <div>
            <div className="flex items-center gap-1"><label htmlFor="registro-confirmacion" className="text-sm font-semibold">Confirmar contraseña</label><AyudaCampo etiqueta="la confirmación" texto="Repite la misma contraseña para evitar errores."/></div>
            <input id="registro-confirmacion" type="password" required autoComplete="new-password" maxLength={72} value={confirmacion} onChange={e => setConfirmacion(e.target.value)} className={campo}/>
          </div>
          <button type="submit" disabled={guardando} className={principal}>{guardando ? 'Creando cuenta...' : 'Crear cuenta'}</button>
        </form>
        <p className="mt-4 text-center text-sm text-jades-muted">¿Ya tienes cuenta? <button type="button" disabled={guardando} onClick={onBackToLogin} className="font-semibold text-jades-primary hover:underline">Iniciar sesión</button></p>
      </>}
    </div>
  </AuthLayout>;
}
