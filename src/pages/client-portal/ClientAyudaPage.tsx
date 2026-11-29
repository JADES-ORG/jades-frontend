import { ArrowRight, Home, ShoppingBag, Wallet, ChevronDown } from "lucide-react";
import type { ClientTab } from "../../layouts/ClientPortalLayout";

export function ClientAyudaPage({ onNavigate }: { onNavigate: (tab: ClientTab) => void }) {
  const opciones = [
    {tab:"resumen",title:"Mi resumen",text:"Revisa tu deuda, crédito disponible y condiciones vigentes.",Icono:Home},
    {tab:"compras",title:"Mis compras",text:"Consulta lo que compraste y el detalle de cada financiamiento.",Icono:ShoppingBag},
    {tab:"pagos",title:"Mis pagos",text:"Revisa vencimientos, intereses y pagos realizados.",Icono:Wallet},
  ] as const;
  const preguntas = [
    ["¿Cómo se calcula mi deuda?","Los importes pendientes incluyen el capital y los intereses de las obligaciones registradas, así como los intereses moratorios cuando corresponden. El importe a cancelar anticipadamente puede variar."],
    ["¿Qué es el capital pendiente?","Es el capital financiado que falta amortizar. Puede incluir intereses capitalizados durante el período de gracia."],
    ["¿Cómo funciona mi límite de crédito?","El crédito disponible indica cuánto puedes utilizar según las condiciones autorizadas por el establecimiento."],
    ["¿Qué pasa si no pago a tiempo?","El sistema considera los días de atraso y, cuando corresponde, aplica la tasa moratoria pactada."],
    ["¿Puedo pagar solo una parte?","No se admiten pagos parciales de la obligación exigible a la fecha de pago."],
    ["¿Puedo adelantar un pago?","Consulta con el establecimiento. El importe del cobro anticipado puede variar según las condiciones de tu crédito."],
    ["¿Dónde consulto mi cronograma?","En Mis compras, abre el detalle de una compra financiada en cuotas."],
    ["¿Cómo cambio de establecimiento?","Selecciona otro establecimiento desde el menú lateral. Cada cuenta se consulta por separado."],
    ["¿Puedo pagar desde JADES?","No. El portal del cliente es de consulta. El administrador del negocio registra los pagos."],
  ];
  return <div className="client-sections client-help">
    <div className="client-heading"><h2>¿En qué podemos ayudarte?</h2><p>Conoce cómo consultar tu cuenta de crédito en JADES.</p></div>
    <div className="client-help-grid three">{opciones.map(({tab,title,text,Icono}) => <button className="client-panel client-help-shortcut" key={tab} onClick={() => onNavigate(tab)}><span className="client-stat-icon"><Icono size={21} aria-hidden="true" /></span><h4>{title}</h4><p>{text}</p><span className="client-link">Ir a {title.toLowerCase()} <ArrowRight size={15} aria-hidden="true" /></span></button>)}</div>
    <section className="client-panel client-faq"><div className="client-panel-heading"><h3>Preguntas frecuentes</h3><p>Selecciona una pregunta para ver su respuesta.</p></div>{preguntas.map(([pregunta,respuesta]) => <details key={pregunta} name="client-faq"><summary>{pregunta}<ChevronDown size={18} aria-hidden="true" /></summary><p>{respuesta}</p></details>)}</section>
  </div>;
}
