import { UserRound, Mail, IdCard, ShieldCheck } from "lucide-react";
import type { LoginResponse } from "../../types/finanzas";
import { Aviso } from "../../features/client-portal/ui";

export function ClientPerfilPage({ usuario, documento }: { usuario: LoginResponse; documento?: string }) {
  const nombre = usuario.nombre?.trim() || "Cliente";
  const iniciales = nombre.split(/\s+/).slice(0, 2).map(p => p[0]).join("").toUpperCase();
  const campos = [
    { etiqueta: "Nombre completo", valor: usuario.nombre?.trim() || "No disponible", Icono: UserRound },
    { etiqueta: "DNI", valor: documento || "No disponible", Icono: IdCard },
    { etiqueta: "Correo de acceso", valor: usuario.correo, Icono: Mail },
    { etiqueta: "Tipo de cuenta", valor: "Cliente", Icono: ShieldCheck },
  ];
  return <div className="client-sections client-profile-page">
    <div className="client-heading"><h2>Mi perfil</h2><p>Consulta los datos de tu cuenta en JADES.</p></div>
    <section className="client-panel">
      <div className="client-profile-heading"><span className="client-profile-avatar" aria-hidden="true">{iniciales}</span><div className="min-w-0"><h3>{nombre}</h3><p>Cuenta de cliente</p></div></div>
      <div className="client-profile-fields">
        <h3>Información personal</h3>
        <dl>{campos.map(({etiqueta,valor,Icono}) => <div key={etiqueta}><dt>{etiqueta}</dt><dd><Icono size={17} aria-hidden="true" /><span className="min-w-0">{valor}</span></dd></div>)}</dl>
      </div>
    </section>
    <Aviso>Los datos de tu perfil son de consulta. Si necesitas corregirlos, comunícate con el administrador del negocio. Para recuperar tu contraseña, utiliza la opción disponible en el inicio de sesión.</Aviso>
  </div>;
}
