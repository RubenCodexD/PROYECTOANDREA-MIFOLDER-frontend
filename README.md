# Mi Folder · Frontend

La página de **Mi Folder**, la guía para armar los folders de titulación en Kardex
(Ingeniería de Sistemas, UPEA). Hecha con **React, TypeScript y Vite**, con
**React Router** (una dirección por pantalla) y **TanStack Query** (pedidos al servidor).

Los datos vienen del repositorio **mi-folder-backend** (Django). La página llama siempre a
`/api/...` en su mismo dominio: en desarrollo Vite reenvía esas llamadas al backend y en producción
lo hace Cloudflare (`worker/index.js`) o nginx. Así la sesión y la protección CSRF funcionan sin CORS.

## Qué hace

- **Inicio (`/`):** presentación **KARDEX · Carrera de Ingeniería de Sistemas** con los logos de la
  UPEA y de la carrera y fotos de la oficina de Kardex que cambian con una transición. Sus colores
  siguen el tema claro u oscuro. Desde ahí se va a **Mis folders (`/folders`)**, la guía.

- **Estudiantes:** ven los requisitos de cada folder, marcan lo que ya tienen, suben su récord
  (se lee en el navegador y **nunca se envía**) para saber cuántos certificados comprar, generan
  sus cartas en PDF y ven lo que les falta. Sin cuenta, su avance queda en el navegador; con
  cuenta, se guarda en el servidor.
- **Seguir mi trámite (sin cuenta):** el botón **"Ya entregué mi folder"** abre una ventana que invita a
  registrarse gratis (con Google o con correo) para guardar el progreso. Quien venció todo **6º semestre**
  (Técnico Superior con monografía) primero **confirma su semestre** subiendo su récord: se comprueba que
  sea un récord y no un historial, y se cuentan de nuevo los certificados. Después del registro, **Mis
  folders** muestra el **Estado de tu folder en Kardex** (lo que el personal registra en recepción; se
  une por el R.U., y solo después de que Kardex vincula la cuenta con el carnet, `CuentaVinculada.tsx`). Archivos: `VentanaSeguir.tsx`, `BotonGoogle.tsx`, `EstadoKardex.tsx`.
- **Celular y aviso de recoger:** al inscribirse se pide el celular (con consentimiento); quien entra con Google lo
  da en una ventana (`CompletarPerfil.tsx`). En Mis folders, la tarjeta *Estado de tu folder en Kardex* muestra la
  línea de tiempo del trámite y el código de Registros y Admisiones; cuando el folder vuelve a Kardex sale un aviso
  en todas las páginas (`AvisoRecoger.tsx`). El personal anota etapa y código y avisa por WhatsApp desde el detalle
  de la recepción (`Recepcion.tsx`, mensajes en `src/nucleo/avisos.ts`).
- **Mis folders (`/folders`) del estudiante con cuenta:** consola con un saludo distinto en cada ingreso (frases en
  `src/nucleo/saludos.ts`) y el recorrido animado de su trámite (`src/nucleo/recorrido.ts`, `src/componentes/MiRecorrido.tsx`).
- **Convocatorias (`/convocatorias`):** la ve todo el mundo; el personal (los cuatro cargos) publica un PDF o una imagen.
  Las fotos se achican y la portada del PDF se saca en el navegador (`src/nucleo/convocatorias.ts`).
- **Mensajes de Kardex:** lo que el personal envía desde `/comunicar` sale en Mis folders (`MensajesKardex.tsx`) y como
  aviso en las demás páginas hasta que el estudiante pulsa "Entendido".
- **Enlaces (`/enlaces`):** Inscripciones (notas, formulario, seguimiento y certificados), Matriculación
  (matrícula y Formulario 01) y el Aula virtual (Moodle). La lista está en `src/pantallas/Enlaces.tsx`.
- **Personal de Kardex:** recepción de folders, comunicar, informes TUS, actas y memorándums, convocatorias, panel de
  seguimiento, fecha de colación, editor de la guía, y personal y permisos (ver la tabla más abajo).

## Cómo correrlo en tu computadora

Necesitas **Node.js 22 o más nuevo** (`node --version`) y el **backend corriendo** en
http://127.0.0.1:8000 (ver su README). Dentro de esta carpeta:

```
npm install
npm run dev
```

Abre **http://localhost:5173**. La página se recarga sola cada vez que guardas un archivo.

Si el backend está en otra dirección, copia `.env.example` como `.env` y cambia `BACKEND_URL`.

**En otra computadora** (bajado desde GitHub) primero arranca el backend: necesita su archivo `.env`,
que no se sube (ver "En otra computadora" en el README del backend). Sin backend, la página abre
pero no carga los datos ni deja ingresar.

### Si dice que `node` "no se reconoce como nombre de un cmdlet…"

Primero mira si Node.js está instalado (PowerShell):

```powershell
Test-Path "C:\Program Files\nodejs\node.exe"
```

- Si responde **`False`**, instala Node.js 22 o más nuevo desde https://nodejs.org y vuelve a abrir VS Code.
- Si responde **`True`**, está instalado pero esa terminal todavía no lo encuentra. Vuelve a cargar las
  rutas de Windows y prueba otra vez:

```powershell
$env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User")
```

```powershell
node --version
```

Ese cambio dura solo en esa terminal. Cerrando **todo VS Code** y abriéndolo de nuevo suele quedar
arreglado para siempre.

### Si `npm` dice "la ejecución de scripts está deshabilitada en este sistema"

PowerShell está bloqueando el archivo `npm.ps1`. Lo más simple es usar **`npm.cmd`** en lugar de `npm`;
no hay que cambiar nada en Windows:

```powershell
npm.cmd install
```

```powershell
npm.cmd run dev
```

Si prefieres seguir escribiendo `npm`, permite los scripts solo para tu usuario (es un cambio de
seguridad de Windows: los scripts hechos en la computadora se ejecutan, y los bajados de internet
necesitan firma):

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned -Force
```

### Si sale `"vite" no se reconoce como un comando interno o externo`

Faltan las librerías del proyecto: la carpeta `node_modules` **no se sube** a GitHub. Instálalas una vez,
dentro de la carpeta del frontend (donde está `package.json`), y espera a que termine sin errores:

```powershell
npm install
```

```powershell
npm run dev
```

Si sigue igual, borra `node_modules` (pasa, por ejemplo, al copiarla de otra computadora o si la
instalación se cortó) y vuelve a instalar:

```powershell
Remove-Item -Recurse -Force node_modules
```

```powershell
npm install --include=dev
```

## Comandos

| Comando | Para qué |
| --- | --- |
| `npm run dev` | Servidor de desarrollo. |
| `npm test` | Pruebas de las reglas (folder, récord, cartas). |
| `npm run typecheck` | Revisa los tipos de TypeScript. |
| `npm run build` | Construye la página para publicar (carpeta `dist/`). |
| `npm run preview` | Abre la página ya construida en http://localhost:4173 con la misma política de seguridad (CSP) que nginx. Úsalo antes de publicar. |

## Cómo está organizado (para aprender)

| Carpeta / archivo | Qué hay ahí |
| --- | --- |
| `src/App.tsx` | Las pantallas y sus direcciones (React Router). **Empieza a leer por aquí.** |
| `src/pantallas/` | Una pantalla por archivo: `MisFolders`, `Folder`, `Calculadora`, `Cartas`, `Asistente`, `Ayuda`, `Editor`, `Cuentas`, `Panel`... |
| `src/componentes/` | Piezas que se repiten: encabezado, anillo de avance, guía de primer uso, imágenes de ejemplo. |
| `src/api/cliente.ts` | El único lugar que habla con el backend (agrega la sesión y el token CSRF). |
| `src/api/consultas.ts` | Consultas con TanStack Query (guarda las respuestas y las vuelve a pedir cuando cambian). |
| `src/api/tipos.ts` | La forma de cada respuesta del backend. Si cambia una en Django, cámbiala aquí. |
| `src/estado/almacen.ts` | El avance del estudiante: se guarda en el navegador y se sube a su cuenta. |
| `src/nucleo/` | Reglas sin pantalla: folders y certificados (`folder.ts`), lector del récord (`record.ts`), cartas (`cartas.ts`). Pruebas en `nucleo.test.ts`. |
| `src/estilos/` | CSS. |
| `src/componentes/Presentacion.tsx` | Pantalla de Inicio: Kardex · Ingeniería de Sistemas · UPEA y fotos que cambian solas. |
| `src/pantallas/MisFolders.tsx` | Mis folders: los cuatro folders, el avance y los pasos. |
| `src/assets/presentacion/` | Logos y fotos de la presentación (WebP, menos de 200 KB cada foto). |
| `public/ejemplos/` | Imágenes de ejemplo de cada requisito: `<id del requisito>.jpg`, menos de 150 KB y 1200 px como máximo. |
| `nginx/default.conf.template` | Configuración de nginx para producción. |

## Publicar en Cloudflare (Workers con archivos estáticos)

`wrangler.jsonc` y `worker/index.js` reenvían `/api` al backend y sirven `dist`; `public/_headers` pone las cabeceras de seguridad. Compilación: `npm run build`, despliegue: `npx wrangler deploy`. Guía completa en `DESPLIEGUE.md` del repositorio backend.

## Publicar en Render

1. Publica primero el backend y copia su dirección (por ejemplo `https://mifolder-api.onrender.com`).
2. Crea un **Web Service** con Docker desde este repositorio (usa el `Dockerfile`).
3. Variable de entorno del servicio: `BACKEND_URL` = la dirección del backend, **sin `/` al final**.
4. En el backend, pon en `CSRF_TRUSTED_ORIGINS` la dirección pública de este frontend
   (por ejemplo `https://mifolder.onrender.com`).

La imagen construye la página con Node y la entrega con nginx, que también reenvía `/api` al backend.

## Seguridad

- **CSP** (en `public/_headers` para Cloudflare y en `nginx/default.conf.template`): el navegador solo ejecuta JavaScript de este mismo
  sitio y del botón de Google; nada escrito dentro del HTML ni de otros dominios. Por eso el tema claro/oscuro está en
  `public/tema.js` y no dentro de `index.html`. Si agregas algo de otro dominio (una fuente, un
  script), hay que permitirlo en `public/_headers`, en la CSP de nginx y en la de `vite.config.ts`.
- El récord académico se lee con **pdf.js 6** dentro del navegador y nunca se envía.
- Antes de publicar, revisa las librerías con `npm audit`.

## Herramientas del personal de Kardex (menú "Kardex")

Cada persona ve solo lo que el Técnico Kardex Académico Universitario le permitió. **Cómo ingresa
cada uno y qué permisos da la técnica** está en el README del backend ("Cómo ingresa cada persona").

| Pantalla | Para | Archivo |
| --- | --- | --- |
| `/kardex` | Inicio del personal: sus herramientas. | `src/pantallas/Kardex.tsx` |
| `/kardex/recepcion` | Auxiliar: recepción de folders con checks y hora. | `src/pantallas/Recepcion.tsx` |
| `/comunicar` | Todo el personal (pestaña del menú): avisar a los estudiantes del Excel en su página y por WhatsApp, y los folders en trámite. | `src/pantallas/Comunicar.tsx`, `ComunicarLista.tsx` |
| `/kardex/informes` | Becarios: informe técnico TUS desde el récord (Word). | `src/pantallas/InformesTus.tsx` |
| `/kardex/documentos` | Consultor(a): acta y memorándums desde el cronograma (fila 4) o la hoja DATOS. Word en .zip por postulante, un solo Word por tipo, o Excel. | `src/pantallas/DocumentosDefensa.tsx` |
| `/panel/personal` | Técnico: personal, permisos y cambio de gestión. | `src/pantallas/PanelPersonal.tsx` |

- Las plantillas Word están en `src/assets/plantillas/`. Los informes TUS usan marcas `{{NOMBRE}}`,
  `{{CI}}`…; el acta y los memorándums usan campos de "combinar correspondencia" de Word («POSTULANTE»…),
  con los nombres de las columnas de la hoja DATOS del Excel. Si el formato cambia en otra gestión, en
  la pantalla de actas se puede subir otra plantilla sin tocar el código.
- El motor está en `src/nucleo/documentos.ts` (llenar Word, leer y crear Excel) y la lectura del
  récord en `src/nucleo/record.ts` (`leerDatosRecord`). Todo corre en el navegador: el récord y el
  Excel no se envían a ningún servidor.

## Certificados de calificaciones (Calculadora)

La regla está en `src/nucleo/folder.ts` (`calcularCertificados`):

- **Un plan:** líneas negras × 3 + 5, redondeado a la decena superior.
- **Dos planes (con homologación):** líneas negras × 3, más las materias del plan anterior de 8 en 8
  (cada grupo, completo o no, son 3 certificados), más 5 extras. No se redondea.
  Ejemplo: 21 líneas y 19 materias del plan 3 → 63 + 9 + 5 = **77**.

## Fondo de conexiones

El encabezado, el pie y todas las pantallas menos Inicio tienen de fondo una red de puntos en movimiento
(`src/componentes/FondoConexiones.tsx`). Usa el color de la pantalla, pone menos puntos en el celular y se
queda quieta si el sistema pide "reducir movimiento". Para quitarla, borra sus líneas en `src/App.tsx` y `src/componentes/Encabezado.tsx`.

## Logo de Kardex y gestión

El logo sale en Inicio junto a los escudos de UPEA y Sistemas, y más grande antes de la
palabra KARDEX (gira al pasar el mouse). El Técnico Académico lo cambia en
**Kardex → Personal y permisos → Logo de Kardex** (se guarda en la base de datos). En la misma pantalla
está **Gestión**, el año que sale en el pie (si no se fija, es el año actual).
El logo original está en `src/assets/presentacion/logo-kardex.webp`.

## Créditos

El pie de todas las páginas muestra al personal de Kardex **con cuenta activa** (técnico, consultor(a)
y auxiliar), que sale del servidor (`GET /api/creditos`): cuando cambia el personal en otra gestión, el
pie cambia solo. Los desarrolladores están en `src/componentes/Encabezado.tsx`, función `Pie`.

Desarrolladores:

- **Andrea Dayana Tancara Quispe**
- Ruben Mamani Estaca
- Maria Yuliana Flores Callari
- Gisel Ariana Yanique Suxo
