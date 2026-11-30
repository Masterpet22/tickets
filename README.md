# Mesa de ayuda

Cada solicitante elige su nombre en la lista e ingresa su contraseña. Puede enviar tickets con asunto y descripción, ambos con un mínimo de cuatro caracteres, y revisar su historial. Puede editar sus tickets nuevos o en curso y opinar sobre los resueltos. El botón **Ver opinión** abre el comentario guardado.

El historial tiene filtros **Pendientes** y **Resueltos**. La marca **Actualizado** aparece cuando el técnico cambia el estado y se quita al abrir el detalle. Al resolver un ticket, el técnico puede dejar una nota que el solicitante verá en ese detalle.

El panel privado muestra la fecha y hora de recepción y de última resolución en hora de República Dominicana (`America/Santo_Domingo`). La hora se registra al cambiar el estado a **Resuelto**. Los tickets resueltos antes de esa función pueden indicar **Sin registro**.

**Análisis de solicitudes** cuenta todos los tickets para identificar quién más solicita. Si hay empate, muestra todas las personas empatadas. El tiempo promedio usa el tiempo transcurrido desde la recepción hasta la última resolución de los tickets que están resueltos y tienen ambas horas registradas.

## Cotizaciones de equipos

En el **Panel privado**, abre **Cotizaciones** para registrar el área o destino, uno o más equipos con sus cantidades y un motivo opcional. Desde el detalle puedes copiar la solicitud para compartirla y cambiar su estado a **Pendiente**, **Cotizada** o **Comprada**.

Al marcar la solicitud como **Cotizada** o **Comprada**, puedes indicar el proveedor y agregar los precios unitarios que conozcas. La app calcula el total en pesos dominicanos o el subtotal de los equipos que ya tienen precio. Desde el detalle puedes descargar un PDF de la solicitud o cotización guardada.

## Inventario

En el **Panel privado**, abre **Inventario** para registrar el equipo, la cantidad y su ubicación. El listado agrupa los equipos por **Oficinas administrativas**, **Almacén P2**, **Almacén P3**, **Almacén azotea**, **Oficina** y **Entregado a**. Para una entrega, escribe el nombre de la persona que recibió el equipo. El botón **Editar** permite cambiar la cantidad o mover el registro a otra ubicación.

## Enlaces de producción

- [Acceso de solicitantes en GitHub Pages](https://masterpet22.github.io/tickets/)
- [Panel privado en GitHub Pages](https://masterpet22.github.io/tickets/#panel)
- [Sitio alternativo en Firebase Hosting](https://tickets-4fccf.web.app/)

El proyecto activo es `tickets-4fccf`. Con el archivo `.env.local` de este equipo, `npm run dev` también usa ese proyecto. Usa el modo de prueba de abajo para trabajar con datos locales.

GitHub Actions publica la rama `main` en GitHub Pages. El flujo usa los cuatro valores `VITE_FIREBASE_*` de `.env.example` configurados como secretos del repositorio. Son los valores del SDK web de Firebase. La compilación los incluye para conectar el navegador a Firebase. Las reglas de Firestore controlan quién puede leer y editar los tickets.

## Cuentas de solicitantes

Los nombres se configuran en `src/requesters.js`. En Firebase Authentication, crea una cuenta de correo y contraseña con la dirección que devuelve `requesterEmail(id)` para cada nombre. La dirección se usa internamente. En Firestore, crea un documento `requesters/{uid}` con el UID de Authentication y los campos de texto `name` y `accountId`. Comparte la contraseña por separado y guárdala en Firebase Authentication.

Cada ticket nuevo guarda el UID del solicitante. Firestore restringe el historial a ese UID y permite al administrador consultar y cambiar el estado de todos los tickets. Los enlaces anteriores abren la pantalla de acceso.

## Prueba local

Usa Node.js 22.12 o posterior y Java 21 o posterior para Firestore Emulator.

1. Ejecuta `npm install`.
2. En una terminal, ejecuta `npm run emulators` y déjala abierta.
3. En otra terminal, ejecuta `npm run demo:setup` para habilitar las cuentas de prueba. En PowerShell, ejecuta `$env:VITE_USE_FIREBASE_EMULATORS = 'true'` antes de `npm run dev`. Cierra esa terminal al terminar para que el ajuste no se use en futuras compilaciones.
4. Abre [http://localhost:5173](http://localhost:5173), selecciona un nombre y usa la contraseña local que imprimió `npm run demo:setup`. El mismo comando imprime el acceso de prueba del **Panel privado**.

El modo local usa Firebase Emulator Suite cuando el servidor de desarrollo se ejecuta sin configuración de Firebase. Los datos de esa sesión se pierden al detener los emuladores salvo que uses las opciones de importación y exportación de Firebase.

## Vincula otro proyecto de Firebase

1. En la consola de Firebase, crea o selecciona un proyecto, registra una aplicación web y crea la base **Cloud Firestore** en modo nativo.
2. En **Authentication → Sign-in method**, habilita **Correo electrónico/contraseña** y configura las cuentas de solicitantes según la sección anterior.
3. En **Authentication → Users**, crea tu cuenta de administración y copia su **UID**. En **Firestore Database → Datos**, crea la colección `admins` y un documento cuyo ID sea exactamente ese UID. Añade el campo `role` de tipo cadena con valor `admin`. Las reglas usan la existencia del documento para dar acceso.
4. Copia `.env.example` a `.env.local` y completa los cuatro valores con la configuración web del proyecto. Este archivo se queda en tu equipo. Usa la configuración web del SDK, sin claves de cuenta de servicio.
5. Publica las reglas con los comandos de abajo. La etiqueta **Modo local** al pie de la página indica que la app está conectada al emulador. Si tienes reglas en uso en un proyecto existente, integra las reglas de `admins`, `requesters` y `tickets` con las de tus otras colecciones antes de publicarlas.

```sh
npx firebase login
npx firebase deploy --only firestore:rules --project TU_ID_DE_PROYECTO
npm run build
npx firebase deploy --only hosting --project TU_ID_DE_PROYECTO
```

El último comando muestra el enlace de Firebase Hosting. Usa la URL con `#panel` para administrar los tickets. Puedes revisar la integración con tu proyecto usando `npm run dev` una vez completada la configuración.

- [Configurar Firebase en una app web](https://firebase.google.com/docs/web/setup)
- [Habilitar el acceso anónimo](https://firebase.google.com/docs/auth/web/anonymous-auth)
- [Publicar reglas de Firestore](https://firebase.google.com/docs/firestore/security/get-started)
- [Implementar Firebase Hosting](https://firebase.google.com/docs/hosting/quickstart)
