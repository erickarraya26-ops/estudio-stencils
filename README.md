# Estudio de stencils

App para crear y corregir stencils de tatuaje a tamaño real en centímetros. Funciona en compu, iPad, celular y tableta desde el navegador, y se instala como app en la pantalla de inicio.

## Equipos compatibles

La app está preparada para equipos antiguos, no solo para los nuevos:

| Equipo | Versión mínima |
|---|---|
| iPad / iPhone | iOS / iPadOS 12 (por ejemplo iPad Air 1, iPad mini 2, iPhone 5s en adelante) |
| Android | Chrome 61 o más nuevo (Android 5 en adelante con Chrome actualizado) |
| Compu | Chrome, Edge, Firefox o Safari de los últimos años |

En equipos con poca memoria la app trabaja con imágenes más livianas, para no trabarse. Si el Apple Pencil o el lápiz no está disponible, se dibuja con el dedo o el ratón.

## Dos formas de usarla

- **Sin servidor (gratis):** subes la carpeta `public` a un hosting gratuito. Cada equipo guarda sus propios diseños, y con «Guardar copia» los pasas de un equipo a otro.
- **Con servidor propio (Docker):** cada tatuador entra con correo y contraseña, y sus diseños aparecen en todos sus equipos automáticamente.

La app detecta sola en cuál de los dos modos está.

---

## Forma gratis: sin servidor

La carpeta `public` ya está lista: no hay que instalar nada. Súbela a cualquiera de estos servicios gratuitos, que te dan una dirección con HTTPS:

- **Netlify:** entra a https://app.netlify.com/drop desde una compu y arrastra la carpeta `public`.
- **Cloudflare Pages:** crea un proyecto, elige «subir archivos» y sube la carpeta `public`.
- **GitHub Pages:** sube el contenido de `public` a un repositorio y activa Pages en la configuración.

Después abre esa dirección en cada equipo y agrégala a la pantalla de inicio (ver abajo).

Importante en este modo:
- Los diseños quedan **dentro de cada equipo**. Si borras los datos del navegador o la app, se borran.
- En iPhone y iPad, **agrégala a la pantalla de inicio**: así Safari no borra los datos guardados.
- Usa **Mis diseños, luego «Guardar copia de todos mis diseños»** de vez en cuando. Ese archivo sirve de respaldo y para pasar tus diseños a otro equipo con «Recuperar una copia».

## Instalarla como app en cada equipo

- **iPad o iPhone:** abre la dirección en **Safari**, toca **Compartir** (el cuadrado con la flecha) y luego **«Agregar a pantalla de inicio»**.
- **Android:** abre la dirección en **Chrome**, toca el menú **⋮** y luego **«Instalar app»** o **«Agregar a pantalla principal»**.
- **Compu:** en Chrome o Edge aparece un ícono de instalar en la barra de direcciones. En otros navegadores, guárdala en favoritos.

Una vez abierta, la app también abre sin internet.

## Imprimir desde el iPad o el celular

En **Imprimir**, toca **Descargar**. Si el equipo no muestra la descarga, toca **«Abrir el archivo»**: se abre el PDF y desde ahí lo imprimes o lo compartes con el botón de compartir del sistema. Siempre elige tamaño real o 100 %.

---

## Con servidor propio, opción 1: servidor con dominio (recomendada para sincronizar)

Sirve con cualquier servidor Linux con Docker. Por ejemplo, un VPS de DigitalOcean, Hetzner, Contabo u Oracle Cloud. Con 1 GB de RAM alcanza.

1. **Compra un dominio** (o usa un subdominio) y crea un registro **A** que apunte a la IP del servidor. Ejemplo: `stencil.tuestudio.com`.
2. **Instala Docker** en el servidor:

   ```bash
   curl -fsSL https://get.docker.com | sh
   ```

3. **Copia esta carpeta** al servidor y entra en ella.
4. **Crea tu archivo de configuración:**

   ```bash
   cp .env.example .env
   ```

   ```bash
   nano .env
   ```

   Pon tu dominio, tu correo y una contraseña de al menos 10 caracteres.
5. **Arranca:**

   ```bash
   docker compose up -d --build
   ```

6. Abre `https://stencil.tuestudio.com`. El certificado HTTPS se crea solo, en uno o dos minutos.
7. Después de entrar por primera vez, **borra la línea `ADMIN_PASSWORD`** del archivo `.env`.

Los puertos 80 y 443 del servidor deben estar abiertos.

## Con servidor propio, opción 2: solo en tu compu o en la red del estudio

```bash
ADMIN_EMAIL=tu@correo.com ADMIN_PASSWORD='una-clave-larga' docker compose -f docker-compose.local.yml up -d --build
```

Abre `http://localhost:8080`. Desde otro equipo de la misma red Wi-Fi, abre `http://IP-de-la-compu:8080`.

Esta opción no usa HTTPS. Úsala solo dentro de tu red, nunca abierta a internet.

## Con servidor propio, opción 3: plataformas que ya dan HTTPS (Render, Railway, Fly.io, Coolify, etc.)

Despliega usando el `Dockerfile` de esta carpeta y configura:

| Variable | Valor |
|---|---|
| `PUBLIC_URL` | `https://la-direccion-que-te-dan` |
| `TRUST_PROXY` | `true` |
| `COOKIE_SECURE` | `true` |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | tu usuario inicial |

Monta un **disco persistente en `/data`**. Ahí se guardan los usuarios y los diseños: si no lo montas, se pierden al reiniciar. La app escucha en el puerto que indique la variable `PORT` (8080 si no hay ninguna).

---

## Usuarios

Con la opción 1 o la 2, estos comandos se ejecutan en el servidor, dentro de la carpeta:

```bash
docker compose exec app node server/cli.js crear-usuario ayudante@correo.com
```

```bash
docker compose exec app node server/cli.js cambiar-clave tu@correo.com
```

```bash
docker compose exec app node server/cli.js borrar-usuario ayudante@correo.com
```

```bash
docker compose exec app node server/cli.js listar
```

Con la opción 2, agrega `-f docker-compose.local.yml` después de `docker compose`. La contraseña se pide por teclado y no queda guardada en el historial. Cada usuario ve solo sus propios diseños. Desde la app también puedes cambiar tu contraseña: entra a **Mis diseños** y baja hasta tu sesión.

## Copias de seguridad

Cada persona puede bajar una copia de sus diseños desde la app: **Mis diseños**, luego **«Guardar copia de todos mis diseños»**.

Para guardar todo el servidor (diseños y usuarios) en un archivo:

```bash
docker run --rm -v "$(basename "$PWD")_stencil-data:/data:ro" -v "$PWD:/respaldo" alpine tar czf /respaldo/stencils-$(date +%F).tgz -C /data .
```

Guarda ese archivo fuera del servidor, por ejemplo en Google Drive. Para restaurarlo, cambia `tar czf ... -C /data .` por `tar xzf /respaldo/ARCHIVO.tgz -C /data` y quita `:ro`.

## Actualizar

Para instalar una versión nueva de la app:

```bash
docker compose up -d --build
```

Tus datos están en un volumen aparte y no se tocan.

---

## Seguridad incluida

- **HTTPS automático** con Let's Encrypt, mediante Caddy. Además, el navegador queda obligado a usar siempre HTTPS (HSTS).
- **Contraseñas** guardadas con *scrypt* y sal única por usuario; nunca en texto. Mínimo 10 caracteres.
- **Sesiones** con un token aleatorio de 256 bits en una cookie `HttpOnly`, `Secure` y `SameSite=Strict` con prefijo `__Host-`. En el servidor solo se guarda la huella SHA-256 del token, y al cambiar la contraseña se cierran las demás sesiones.
- **Límite de intentos:** tras 8 contraseñas incorrectas para el mismo correo, o 10 desde la misma conexión, el acceso se bloquea 15 minutos. Además hay un límite general de peticiones.
- **Protección CSRF:** cabecera propia obligatoria y verificación del origen en todo lo que cambia datos.
- **Cabeceras de seguridad:** CSP estricta sin código en línea ni recursos externos, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer` y `Permissions-Policy`.
- **Archivos subidos:** solo se aceptan JPG, PNG y WebP, comprobados por su contenido real, de máximo 20 MB. Los nombres de archivo y las rutas se validan, y cada usuario solo puede leer lo suyo.
- **Contenedor:**
  - corre sin root (usuario `node`);
  - sistema de archivos de solo lectura;
  - sin capacidades extra (`cap_drop: ALL`, `no-new-privileges`);
  - sin npm dentro de la imagen;
  - con límite de memoria y procesos, y chequeo de salud.
- **Pocas dependencias:** el servidor usa solo módulos de Node. La única librería es jsPDF 4.2.1 (sin vulnerabilidades conocidas al momento), que el navegador usa para armar el PDF. esbuild solo se usa al construir.
- **Copias recuperadas:** al recuperar una copia, cada diseño se vuelve a validar y las imágenes se convierten sin conexiones externas.

## Variables de entorno

| Variable | Para qué | Valor por defecto |
|---|---|---|
| `PORT` | Puerto interno | `8080` |
| `DATA_DIR` | Carpeta de datos | `/data` |
| `PUBLIC_URL` | Dirección pública (para verificar el origen) | — |
| `TRUST_PROXY` | `true` si hay un proxy delante (Caddy, Render…) | `false` |
| `COOKIE_SECURE` | `false` solo para uso local sin HTTPS | `true` |
| `SESSION_DAYS` | Días que dura la sesión | `30` |
| `MAX_IMAGE_MB` | Tamaño máximo de foto | `20` |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Usuario inicial (solo si no hay ninguno) | — |

## Desarrollo sin Docker

El código de la app está en `src/app.js`. El comando `npm run build` lo convierte para navegadores antiguos y lo deja en `public/app.js`, junto con jsPDF. Necesitas Node 20 o más nuevo:

```bash
npm install
```

```bash
npm run build
```

```bash
DATA_DIR=./datos COOKIE_SECURE=false ADMIN_EMAIL=tu@correo.com ADMIN_PASSWORD='clave-larga-123' npm start
```
