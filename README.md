# JADES Frontend

Aplicación web de JADES, sistema de control de cuentas corrientes y ventas al crédito para pequeños establecimientos. Proyecto académico del curso SI642 – Finanzas e Ingeniería Económica, UPC (ciclo 2026-20, sección 7666).

- [Backend REST](https://github.com/JADES-ORG/jades-backend)
- [Diseño en Figma](https://www.figma.com/design/ZIZvTLg4ph5yDs761XVrdh/JADES?node-id=731-405)
- [Aplicación desplegada](https://77.113.176.108) (entorno académico, sujeto a disponibilidad).

## Tecnologías

| Tecnología | Uso |
|---|---|
| React 19 | Interfaz de usuario |
| TypeScript 7 | Tipado del código |
| Vite 8 | Desarrollo y compilación |
| Tailwind CSS 4 | Estilos |
| React Router 7 | Navegación |
| Axios | Consumo de API REST |
| Lucide React | Iconos |
| Oxlint | Validación estática |
| Docker y Nginx | Empaquetado y publicación |

## Funcionalidades

- **Administrador del sistema:** administración de tiendas y administradores de negocio.
- **Administrador del negocio:** dashboard, clientes, condiciones crediticias, catálogo, ventas de pago único o cuotas, simulación de financiamiento, cronogramas, pagos, cortes y cobranzas, configuración de tienda.
- **Cliente:** consulta de tiendas vinculadas, cuentas corrientes, compras, obligaciones, cronogramas y pagos.

El sistema trabaja con PEN y USD según las condiciones pactadas por cliente. Los importes y resultados financieros provienen del backend; la interfaz no sustituye las validaciones de negocio. El dashboard separa los cobros por moneda, vencimiento y fecha efectiva de pago.

## Estructura

```text
src/
├── api/          Consumo de servicios REST
├── components/   Componentes reutilizables
├── features/     Lógica y modelos de funcionalidades
├── layouts/      Estructuras de navegación
├── pages/        Pantallas por rol
├── types/        Tipos compartidos
├── App.tsx       Aplicación y rutas
├── index.css     Estilos generales
└── main.tsx      Punto de entrada
```

## Ejecución local

### Requisitos

Node.js 24 y npm. El backend debe estar ejecutándose en el puerto 8080 y conectado a PostgreSQL. Consulta su README para configurar la base de datos y las variables de entorno.

### Instalación

```bash
git clone https://github.com/JADES-ORG/jades-frontend.git
cd jades-frontend
npm ci
```

Copia `.env.example` a `.env` y configura:

```dotenv
VITE_API_URL=http://localhost:8080/api/v1
```

En PowerShell puedes utilizar `Copy-Item .env.example .env`. No incluyas contraseñas, tokens ni secretos en variables `VITE_*`: estas se incorporan al código del navegador.

```bash
npm run dev
```

Accede a http://localhost:5173. El origen permitido por el backend debe coincidir con la dirección del frontend. Para iniciar sesión utiliza una cuenta autorizada del entorno de pruebas.

## Compilación y validación

```bash
npm run lint
npm run build
npm run preview
```

La compilación genera los archivos estáticos en `dist/`. El comando `preview` permite revisar la compilación localmente; no sustituye al servidor de producción.

## Autenticación e integración

La aplicación consume la API REST de Spring Boot y utiliza JWT para las solicitudes autenticadas. Las rutas y las pantallas dependen del rol; el backend verifica los permisos de cada operación. La moneda de los créditos es la pactada con cada cliente y las ventas en USD requieren precios USD definidos en el catálogo. Las imágenes protegidas se solicitan con autenticación.

## Docker y despliegue

```bash
docker build -t jades-frontend:1.0 .
```

El Dockerfile emplea Node.js 24 Alpine para instalar dependencias y compilar React. Define `VITE_API_URL=/api/v1` durante la compilación y copia los archivos estáticos a Nginx Alpine. La configuración `nginx.conf`:

- Sirve la aplicación en el puerto 80 del contenedor.
- Permite navegar directamente a las rutas de React mediante el fallback a `index.html`.
- Redirige las solicitudes `/api/` al servicio Docker `backend:8080`.

La imagen se ejecuta junto con el backend en la misma red de Docker Compose. No es suficiente iniciar el frontend aislado sin un servicio backend resoluble por ese nombre.

```text
Navegador -> HTTPS / Caddy -> Nginx / React -> Spring Boot -> RDS PostgreSQL
```

El despliegue académico utiliza EC2 con Amazon Linux 2023 y RDS PostgreSQL 16. Las imágenes se construyeron localmente y se transfirieron a EC2 mediante SCP; Caddy administra HTTPS. El puerto del frontend se publica únicamente en loopback (127.0.0.1:8088) para administración local, mientras que Caddy atiende el acceso público. Los servicios y las variables privadas se definen en la carpeta de despliegue de EC2; consulta el README del backend para la configuración de referencia.

El despliegue es manual, sin ECR ni CI/CD. No se incluyen credenciales reales ni archivos privados de configuración en GitHub.
