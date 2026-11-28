import React, { useState } from 'react';
import { Mail, UserRound } from 'lucide-react';
import { registrarCliente, registrarCondicionCrediticia } from '../../api/clientes';
import { obtenerMensajeError } from '../../api/errores';
import type { ClienteResponse } from '../../types/clientes';
import { CONDICIONES_INICIALES, validarCondiciones, type CondicionesForm } from '../../features/clientes/model';
import { CondicionesCreditoForm, Campo, inputClase } from './CondicionesCreditoForm';
import { AvisoError, BotonesModal, ModalShell, NotaInfo, cuerpoModal } from './ModalShell';

interface RegistrarClienteModalProps {
  idTienda: number;
  onClose: () => void;
  onClientRegistered: (cliente: ClienteResponse) => void;
}

export const RegistrarClienteModal: React.FC<RegistrarClienteModalProps> = ({ idTienda, onClose, onClientRegistered }) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [correo, setCorreo] = useState('');
  const [condiciones, setCondiciones] = useState<CondicionesForm>(CONDICIONES_INICIALES);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [clienteCreado, setClienteCreado] = useState<ClienteResponse | null>(null);

  const cerrar = () => {
    if (clienteCreado) onClientRegistered(clienteCreado);
    onClose();
  };

  const continuar = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStep(2);
  };

  const registrar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    const validacion = validarCondiciones(condiciones);
    if ('error' in validacion) {
      setError(validacion.error);
      return;
    }
    setError(null);
    setGuardando(true);
    let cliente = clienteCreado;
    try {
      if (!cliente) {
        cliente = await registrarCliente(idTienda, { correoCliente: correo.trim().toLowerCase() });
        setClienteCreado(cliente);
      }
      await registrarCondicionCrediticia(idTienda, cliente.id, validacion.solicitud);
      onClientRegistered(cliente);
      onClose();
    } catch (err) {
      const mensaje = obtenerMensajeError(err);
      setError(cliente ? 'El cliente quedó vinculado, pero no se guardaron sus condiciones: ' + mensaje : mensaje);
      if (!cliente) setStep(1);
    } finally {
      setGuardando(false);
    }
  };

  return <ModalShell
    titulo={step === 1 ? 'Registrar cliente' : 'Condiciones de crédito'}
    descripcion={step === 1 ? 'Vincula una cuenta personal de JADES a tu establecimiento.' : 'Completa las condiciones pactadas para finalizar el registro.'}
    onClose={cerrar} bloqueado={guardando}
  >
    {step === 1 ? <form onSubmit={continuar} className={cuerpoModal}>
      <Campo id="vincular-correo" label="Correo del cliente" ayuda="Ingresa el mismo correo que el cliente utilizó al crear su cuenta personal.">
        <input id="vincular-correo" type="email" required maxLength={150} autoComplete="off" value={correo} onChange={e => setCorreo(e.target.value)} placeholder="cliente@ejemplo.com" className={inputClase}/>
      </Campo>
      <NotaInfo>El cliente debe crear su propia cuenta desde la pantalla de inicio de sesión. No necesitas solicitar su contraseña ni registrar nuevamente su DNI.</NotaInfo>
      <AvisoError mensaje={error}/>
      <BotonesModal onCancelar={cerrar} textoGuardar="Continuar" textoGuardando="Continuar" guardando={false}/>
    </form> : <form onSubmit={registrar} noValidate className={cuerpoModal}>
      <div className="flex min-w-0 items-center gap-3 rounded-xl border border-jades-line bg-jades-soft p-3">
        {clienteCreado ? <UserRound className="size-5 shrink-0 text-jades-primary"/> : <Mail className="size-5 shrink-0 text-jades-primary"/>}
        <div className="min-w-0">
          <p className="break-words text-sm font-semibold">{clienteCreado?.nombreCliente ?? correo}</p>
          <p className="text-xs text-jades-muted">{clienteCreado ? 'Cuenta vinculada · DNI ' + clienteCreado.dniCliente : 'Cuenta que se vinculará al guardar'}</p>
        </div>
      </div>
      <CondicionesCreditoForm valores={condiciones} onChange={setCondiciones} modo="registro" deshabilitado={guardando}/>
      <NotaInfo>Base 360/30. El periodo de gracia se determina con la fecha de compra y el ciclo, antes de calcular la cuota francesa.</NotaInfo>
      <AvisoError mensaje={error}/>
      <BotonesModal onCancelar={() => { if (clienteCreado) cerrar(); else { setError(null); setStep(1); } }}
        textoCancelar={clienteCreado ? 'Registrar condiciones después' : 'Atrás'}
        textoGuardar={clienteCreado ? 'Guardar condiciones' : 'Registrar cliente'}
        textoGuardando="Guardando..." guardando={guardando}/>
    </form>}
  </ModalShell>;
};
