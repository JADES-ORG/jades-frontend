import React from 'react';
import { ArrowRight, BookOpen, Calendar, Check, ChevronDown, CreditCard, HelpCircle, Home, Package, Settings, ShoppingCart, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { StoreTab } from '../../layouts/StoreAdminLayout';

interface StoreAyudaPageProps {
  onNavigateTab: (tab: StoreTab) => void;
}

const modulos: { titulo: string; tab: StoreTab; icono: LucideIcon; descripcion: string }[] = [
  {
    titulo: 'Inicio',
    tab: 'inicio',
    icono: Home,
    descripcion: 'Consulta cuánto tienes por cobrar, los pagos recibidos este mes, los vencimientos de los próximos 7 días y las deudas en mora.',
  },
  {
    titulo: 'Clientes',
    tab: 'clientes',
    icono: Users,
    descripcion: 'Vincula al cliente mediante el correo de su cuenta personal de JADES, establece sus condiciones de crédito y consulta sus compras, cuotas y pagos.',
  },
  {
    titulo: 'Productos y servicios',
    tab: 'productos',
    icono: Package,
    descripcion: 'Administra tu catálogo, registra los precios al contado y a crédito en las monedas disponibles y define las modalidades de pago permitidas.',
  },
  {
    titulo: 'Nueva venta',
    tab: 'nueva_venta',
    icono: ShoppingCart,
    descripcion: 'Selecciona al cliente y los productos, elige pago único o en cuotas y revisa el cálculo automático de intereses, fechas y crédito disponible antes de confirmar.',
  },
  {
    titulo: 'Pagos',
    tab: 'pagos',
    icono: CreditCard,
    descripcion: 'Busca obligaciones por cliente o referencia, filtra por moneda, estado y fecha, registra cobros, consulta pagos anteriores o liquida créditos en cuotas.',
  },
  {
    titulo: 'Cortes y cobranzas',
    tab: 'cortes',
    icono: Calendar,
    descripcion: 'Consulta los reportes mensuales por cliente, distingue las deudas del ciclo de las anteriores y exporta el reporte general o individual a Excel.',
  },
  {
    titulo: 'Configuración',
    tab: 'configuracion',
    icono: Settings,
    descripcion: 'Actualiza el nombre comercial, tipo de negocio, teléfono y correo de contacto. Los datos legales y las cuentas de acceso los gestiona el administrador del sistema.',
  },
];

const preguntas = [
  {
    pregunta: '¿Cómo registro a un nuevo cliente?',
    respuesta: 'El cliente debe crear primero su cuenta personal en JADES con sus datos y un DNI que no esté registrado. En Clientes, selecciona Nuevo cliente, ingresa su correo y establece las condiciones de crédito pactadas para tu negocio.',
  },
  {
    pregunta: '¿Qué precio se utiliza en una venta a crédito?',
    respuesta: 'JADES utiliza el precio a crédito de cada producto o servicio en la moneda pactada con el cliente. Sobre el monto de la compra se calculan los intereses del financiamiento según la tasa y las fechas correspondientes.',
  },
  {
    pregunta: '¿Cómo se calculan las cuotas y el crédito disponible?',
    respuesta: 'Al elegir pago en cuotas y seleccionar su cantidad, JADES calcula el periodo de gracia, suma sus intereses al capital y genera el cronograma mediante el método francés. El crédito disponible disminuye por el capital que se utiliza, incluida la capitalización del periodo de gracia cuando corresponde. La última cuota puede variar ligeramente por el redondeo a dos decimales.',
  },
  {
    pregunta: '¿Qué sucede si una compra se realiza después del corte?',
    respuesta: 'La compra se asigna al siguiente ciclo de facturación según la fecha y hora de corte pactadas. La fecha de pago y, si corresponde, el inicio de las cuotas se ajustan a ese ciclo.',
  },
  {
    pregunta: '¿Qué sucede si un cliente no paga a tiempo?',
    respuesta: 'La obligación pasa a estar en mora después del vencimiento. JADES calcula los intereses por los días de atraso según la tasa moratoria pactada y los muestra por separado del capital y del interés por financiamiento.',
  },
  {
    pregunta: '¿Puedo cobrar antes del vencimiento?',
    respuesta: 'Sí. Para el pago único, JADES recalcula el interés hasta la fecha efectiva del pago. En créditos en cuotas se puede adelantar la cuota del mes correspondiente sin reducir su interés pactado, siempre que sea la pendiente más antigua. También se puede liquidar el crédito desde el mes de la primera cuota; las cuotas de meses posteriores se liquidan por su capital pendiente, sin sus intereses futuros.',
  },
  {
    pregunta: '¿Qué sucede si modifico las condiciones de crédito?',
    respuesta: 'Las nuevas ventas utilizan las condiciones vigentes del cliente. Las ventas anteriores conservan las tasas y fechas originalmente pactadas. La moneda del crédito no se modifica desde el formulario de edición.',
  },
  {
    pregunta: '¿Cómo consulto y descargo un reporte de cobranza?',
    respuesta: 'En Cortes y cobranzas, selecciona el periodo de facturación. El mes actual aparece por defecto. Puedes consultar periodos anteriores o el siguiente como preliminar, siempre con los saldos calculados al día de hoy. Antes del corte, el reporte es preliminar. El servidor genera el listado automáticamente al llegar la fecha y hora pactadas; el estado Cerrado confirma que se registró la generación. Usa Exportar a Excel para descargar el reporte general o abre el detalle de un cliente para exportar únicamente su reporte. Se incluyen por separado las obligaciones del ciclo, las deudas anteriores y los cobros del mes. Los pagos del corte realizados en otro mes se muestran como referencia sin sumarlos al cobrado del mes seleccionado.',
  },
];

const reglas = [
  'Los cálculos utilizan la base financiera de un año comercial de 360 días y meses de 30 días.',
  'Los planes mensuales utilizan el método francés vencido simple ordinario.',
  'No se confirma una venta que exceda el crédito disponible o el plazo máximo pactado.',
  'Las obligaciones se pagan por su importe completo. En créditos en cuotas, se debe cancelar primero la cuota pendiente más antigua.',
];

export const StoreAyudaPage: React.FC<StoreAyudaPageProps> = ({ onNavigateTab }) => (
  <div className="space-y-[18px]">
    <header>
      <h2 className="text-xl font-bold tracking-tight text-jades-ink">Centro de ayuda</h2>
      <p className="mt-1 text-sm text-jades-muted">Aprende a gestionar tu negocio y sus ventas a crédito con JADES.</p>
    </header>

    <section className="flex items-start gap-4 rounded-xl border border-jades-line bg-jades-soft p-5">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white text-jades-primary">
        <BookOpen aria-hidden="true" className="size-6"/>
      </span>
      <div>
        <h3 className="text-base font-bold text-jades-ink">¿Cómo podemos ayudarte?</h3>
        <p className="mt-1 text-sm leading-relaxed text-jades-muted">Selecciona el módulo que deseas utilizar y conoce sus principales funciones.</p>
      </div>
    </section>

    <section aria-labelledby="ayuda-modulos" className="space-y-3">
      <h3 id="ayuda-modulos" className="text-base font-bold text-jades-ink">Cómo usar cada módulo</h3>
      <div className="grid grid-cols-1 gap-[14px] md:grid-cols-2">
        {modulos.map(({ titulo, tab, icono: Icono, descripcion }) => (
          <button key={tab} type="button" onClick={() => onNavigateTab(tab)} aria-label={'Ir a ' + titulo}
            className="group flex min-h-[145px] min-w-0 items-start gap-4 rounded-xl border border-jades-line bg-white p-5 text-left transition hover:border-jades-primary hover:shadow-sm">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-jades-soft text-jades-primary">
              <Icono aria-hidden="true" className="size-5"/>
            </span>
            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-bold text-jades-ink group-hover:text-jades-primary">{titulo}</h4>
              <p className="mt-2 text-[13px] leading-relaxed text-jades-muted">{descripcion}</p>
              <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-jades-primary">
                Ir al módulo <ArrowRight aria-hidden="true" className="size-3.5"/>
              </span>
            </div>
          </button>
        ))}
      </div>
    </section>

    <section aria-labelledby="ayuda-preguntas" className="overflow-hidden rounded-xl border border-jades-line bg-white">
      <div className="flex items-start gap-3 border-b border-jades-line p-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-jades-soft text-jades-primary">
          <HelpCircle aria-hidden="true" className="size-5"/>
        </span>
        <div>
          <h3 id="ayuda-preguntas" className="text-base font-bold text-jades-ink">Preguntas frecuentes</h3>
          <p className="mt-1 text-[13px] text-jades-muted">Resuelve las dudas más comunes sobre créditos, pagos y cobranzas.</p>
        </div>
      </div>
      <div className="divide-y divide-jades-line px-5">
        {preguntas.map(({ pregunta, respuesta }) => (
          <details key={pregunta} className="group">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-4 text-sm font-semibold text-jades-ink hover:text-jades-primary [&::-webkit-details-marker]:hidden">
              <span>{pregunta}</span>
              <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-jades-muted transition-transform group-open:rotate-180"/>
            </summary>
            <p className="pb-4 pr-6 text-[13px] leading-relaxed text-jades-muted">{respuesta}</p>
          </details>
        ))}
      </div>
    </section>

    <section aria-labelledby="ayuda-reglas" className="rounded-xl border border-jades-line bg-white p-5">
      <h3 id="ayuda-reglas" className="text-base font-bold text-jades-ink">Reglas importantes</h3>
      <p className="mt-1 text-[13px] text-jades-muted">Ten en cuenta estas condiciones al registrar una operación.</p>
      <ul className="mt-4 space-y-3">
        {reglas.map(regla => (
          <li key={regla} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-jades-muted">
            <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-jades-primary"/>
            <span>{regla}</span>
          </li>
        ))}
      </ul>
    </section>
  </div>
);
