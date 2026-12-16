<<<<<<< HEAD
# CAMADA — Plataforma de adopción

Primera versión local de CAMADA. Incluye la página pública, catálogo, acceso, registro de publicadores, panel del publicador y panel del administrador.

## Tecnologías

- Node.js + Express
- EJS para las vistas del servidor
- Bootstrap 5.3 para el diseño adaptable
- MySQL 8.4
- Multer para fotografías opcionales de cachorros

Se usa una sola aplicación Express. No necesitas levantar un frontend y un backend por separado.

## 1. Requisitos

- Node.js 18 o superior (recomendado Node.js 20 LTS o 22 LTS).
- MySQL Server 8.0 o superior; probado como objetivo para MySQL 8.4.
- MySQL Workbench (opcional, recomendado para ejecutar el SQL).
- Visual Studio Code.

## 2. Crear la base de datos

1. Abre MySQL Workbench y conéctate a tu servidor local.
2. Abre `database/camada.sql`.
3. Ejecuta todo el script.
4. Verifica que aparezca la base `camada_db`.

También puedes usar la consola:

```bash
mysql -u root -p < database/camada.sql
```

## 3. Configurar el proyecto

Desde la carpeta raíz `CAMADA`:

```bash
npm install
```

Copia `.env.example` y nómbralo `.env`. En Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Edita `.env` con tu conexión local de MySQL. Si tu usuario root no tiene contraseña, deja `DB_PASSWORD=` vacío. Cambia también `ADMIN_PASSWORD` por una contraseña propia.

## 4. Crear el administrador

```bash
npm run db:admin
```

El administrador se crea a partir de `ADMIN_NAME`, `ADMIN_EMAIL` y `ADMIN_PASSWORD` del archivo `.env`. Su contraseña se guarda como hash. El registro público nunca permite crear administradores.

## 5. Ejecutar CAMADA

Modo desarrollo:

```bash
npm run dev
```

O modo normal:

```bash
npm start
```

Abre en tu navegador: <http://localhost:3000>

## Flujo de prueba

1. Entra a la página principal y revisa el catálogo.
2. Pulsa **Publicar una camada**: el sistema te lleva al login.
3. Crea una cuenta desde **Registrarme como publicador**.
4. En el panel del publicador, revisa Inicio, publica una camada y actualiza Mi perfil.
5. Desde el catálogo, prueba el botón **Comunicar por WhatsApp**; abre el chat del publicador con un mensaje preparado. Para revisar toda la información y probar Me gusta o reportes, entra al detalle haciendo clic en la fotografía del cachorro.
6. Cierra sesión e ingresa con el administrador configurado en `.env`.
7. Revisa Inicio, Publicadores y Reportes.

## Fotografías

El ZIP incluye fotografías referenciales para la portada y las pantallas de acceso (`public/img/hero-camada.jpg` y `public/img/puppies/`). Son imágenes de muestra; no representan cachorros reales disponibles para adopción.

Las fotografías reales de cada publicación se suben desde el formulario (JPG, PNG o WEBP; máximo 5 MB por archivo) y se guardan en `public/uploads/cachorros/`. La base de datos conserva la ruta del archivo en `cachorros.foto_path`, no la imagen binaria.

## Base de datos y criterios

- Nombres, colores, ubicación y varios textos breves usan longitudes controladas (25 o 30 caracteres cuando corresponde).
- El correo admite hasta 100 caracteres por compatibilidad con direcciones de correo reales.
- `password_hash` usa 60 caracteres, que corresponden al hash bcrypt generado por la aplicación; nunca se guardan contraseñas en texto plano.
- No hay campos `DECIMAL` porque CAMADA no maneja precios ni importes.
- Las relaciones usan claves foráneas, índices y restricciones `CHECK`.
- Incluye la vista `vw_resumen_admin`, la vista `vw_catalogo_publico`, el procedimiento `sp_resumen_publicador` y triggers de auditoría para cambios de estado.
- Los likes se limitan a uno por navegador y camada mediante un token aleatorio y una restricción `UNIQUE`.

## Alcance de esta versión

- Público: inicio, catálogo y detalle de camada. El catálogo permite contactar directamente al publicador por WhatsApp.
- Autenticación: login y registro exclusivo para publicadores; el administrador se crea localmente mediante script.
- Publicador: Inicio, Publicar nueva camada y Mi perfil.
- Administrador: Inicio, Publicadores y Reportes. El Inicio incluye un gráfico sencillo del estado de los cachorros.
- Los paneles muestran gráficos de barras simples para revisar la distribución de cachorros disponibles, en proceso y adoptados.
- No incluye pasarela de pagos, mensajería interna ni gestión separada de cachorros para administración.

## Consideraciones antes de publicar en internet

Esta entrega está preparada para desarrollo local y demostración. Antes de desplegar en producción se debe configurar HTTPS, una sesión persistente (por ejemplo, MySQL o Redis), protección CSRF, política de privacidad, backups automáticos, moderación y controles adicionales para los archivos subidos. Bootstrap se carga desde CDN, por lo que la primera carga requiere conexión a internet.
=======
# CAMADA

Plataforma local para conectar familias que publican camadas de cachorros con personas interesadas en adoptar.

## Primera entrega local

El proyecto completo se entrega como archivo `CAMADA-local.zip` en la conversación donde se preparó esta primera versión. Extrae el ZIP para obtener el código, scripts SQL y guía de instalación.

La aplicación utiliza Node.js, Express, EJS, Bootstrap y MySQL. Consulta el `README.md` incluido dentro del ZIP para configurar `.env`, crear la base de datos, generar el administrador e iniciar CAMADA en `http://localhost:3000`.

Las fotografías de ejemplo se dejaron como espacios reservados; no se incluyen imágenes de perritos. La carpeta de carga está preparada para incorporar tus propias fotografías.

> Estado del repositorio: este README es el primer commit de documentación. El código fuente de la primera entrega está en el ZIP adjunto en la conversación y todavía no se ha sincronizado archivo por archivo en GitHub.
>>>>>>> 0557faf6484cf319ffbbadd35a05a106c26126ba
