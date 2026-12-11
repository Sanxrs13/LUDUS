# Publicar Ludus sin salir del plan Spark

La aplicación se divide en dos servicios: Firebase Hosting sirve las páginas y Cloud Firestore guarda los datos. La API Node.js corre en un servicio web gratuito de Render porque Firebase requiere Blaze para ejecutar funciones Node.js. Render puede suspenderse por inactividad y tardar hasta cerca de un minuto en despertar; los datos permanecen en Firestore.

## 1. Crear la base de datos Firebase

1. En [Firebase Console](https://console.firebase.google.com/), crea un proyecto y conserva el plan Spark.
2. Crea la base de datos Cloud Firestore en modo producción. El código usa la base de datos predeterminada del proyecto.
3. No hace falta activar Firebase Authentication: las cuentas de Ludus las gestiona la API, que guarda hashes de contraseña y aplica los roles en el servidor.
4. Crea una cuenta de servicio con el rol **Cloud Datastore User** (`roles/datastore.user`) y guarda el JSON privado. No lo agregues al proyecto ni al repositorio. Ese rol permite leer y escribir los documentos de Firestore que usa Ludus.

## 2. Publicar la API

1. Sube **esta carpeta `app`** a un repositorio privado de GitHub.
2. En Render, crea un servicio **Web Service** conectado a ese repositorio. Usa `app` como raíz si subiste el directorio padre; los comandos son `npm install` y `npm start`. También puedes crear el servicio desde `render.yaml`.
3. En las variables privadas del servicio configura:
   - `FIREBASE_SERVICE_ACCOUNT_JSON`: contenido completo del JSON de la cuenta de servicio.
   - `LUDUS_ADMIN_USER`: nombre de administrador de 3 a 20 caracteres (letras, números o guion bajo).
   - `LUDUS_ADMIN_EMAIL`: correo del administrador.
   - `LUDUS_ADMIN_PASSWORD`: contraseña de 6 a 64 caracteres.
   - `LUDUS_ALLOWED_ORIGIN`: origen del sitio Firebase, por ejemplo `https://ID-DEL-PROYECTO.web.app`.
4. Espera el primer despliegue y copia la URL `https://...onrender.com` del servicio.

El servidor crea la cuenta administradora solo cuando aún no hay una. No utiliza el `admin/admin123` de prueba del proyecto original.

## 3. Conectar el sitio con la API y publicar Hosting

1. Edita `Scripts/config.js`: sustituye `https://CAMBIA-ESTO.onrender.com` por la URL real de Render.
2. En una terminal, desde esta carpeta, instala Firebase CLI si no está instalada: `npm install -g firebase-tools`.
3. Ejecuta `firebase login` y `firebase use --add`; elige el proyecto recién creado.
4. Ejecuta `firebase deploy --only hosting,firestore:rules`.
5. Abre el dominio `.web.app`, crea una cuenta y comprueba el acceso, el guardado de puntuaciones y los datos en Firestore.

Si asignas un dominio propio, cambia `LUDUS_ALLOWED_ORIGIN` en Render para que coincida exactamente con ese origen y vuelve a desplegar el servicio.

## Datos y límites

- No se copiaron los JSON locales ni las cuentas de prueba. Esto evita publicar las claves que el LEEME original advertía que estaban en texto plano. El primer acceso será con la cuenta administradora creada desde Render; los jugadores se registran desde Ludus.
- Los datos que ya existan en los JSON deben revisarse y migrarse explícitamente si quieres conservarlos. No subas esos archivos al repositorio.
- Las sesiones activas se pierden cuando Render reinicia la API; basta volver a iniciar sesión.
- Las reglas de Firestore bloquean el acceso directo del navegador. El servidor usa Firebase Admin con el secreto privado.
- La puntuación todavía se calcula en el navegador y solo se valida como número y rango en la API, igual que en el proyecto de origen. Eso permite manipular resultados; para una competición pública habría que validar partidas en servidor.
- Render gratuito suspende el servicio tras 15 minutos sin tráfico. El primer acceso después puede esperar cerca de un minuto.
- Firestore Spark incluye cuotas gratuitas diarias; al agotarse, las operaciones del producto pueden detenerse hasta el siguiente ciclo.

Documentación: [planes Spark y Blaze](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans), [precios de Firestore](https://firebase.google.com/docs/firestore/pricing), [límites de Render gratis](https://render.com/docs/free).
