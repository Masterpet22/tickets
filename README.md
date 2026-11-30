# Mesa de ayuda

Comparte un enlace interno para que tus compañeros envíen solicitudes. Cada persona deja su nombre, correo, asunto y descripción, y recibe un código después de que Firebase confirma el guardado. En el panel privado puedes buscar por código, asunto, nombre o correo y cambiar el estado a **Nuevo**, **En curso** o **Resuelto**. El correo se usa como dato de contacto para responder manualmente.

## Enlaces de producción

- [Formulario en GitHub Pages](https://masterpet22.github.io/tickets/)
- [Panel privado en GitHub Pages](https://masterpet22.github.io/tickets/#panel)
- [Sitio alternativo en Firebase Hosting](https://tickets-4fccf.web.app/)

El proyecto activo es `tickets-4fccf`. Con el archivo `.env.local` de este equipo, `npm run dev` también usa ese proyecto. Usa el modo de prueba de abajo para trabajar con datos locales.

GitHub Actions publica la rama `main` en GitHub Pages. El flujo usa los cuatro valores `VITE_FIREBASE_*` de `.env.example` configurados como secretos del repositorio. Son los valores del SDK web de Firebase. La compilación los incluye para conectar el navegador a Firebase. Las reglas de Firestore controlan quién puede leer y editar los tickets.

## Prueba local

Usa Node.js 22.12 o posterior y Java 21 o posterior para Firestore Emulator.

1. Ejecuta `npm install`.
2. En una terminal, ejecuta `npm run emulators` y déjala abierta.
3. En otra terminal, ejecuta `npm run demo:setup` para habilitar un administrador de prueba. En PowerShell, ejecuta `$env:VITE_USE_FIREBASE_EMULATORS = 'true'` antes de `npm run dev`. Cierra esa terminal al terminar para que el ajuste no se use en futuras compilaciones.
4. Abre [http://localhost:5173](http://localhost:5173). Envía una solicitud y entra a **Panel privado**. Usa el correo y la contraseña que imprimió `npm run demo:setup`.

El modo local usa Firebase Emulator Suite cuando el servidor de desarrollo se ejecuta sin configuración de Firebase. Los datos de esa sesión se pierden al detener los emuladores salvo que uses las opciones de importación y exportación de Firebase.

## Vincula otro proyecto de Firebase

1. En la consola de Firebase, crea o selecciona un proyecto, registra una aplicación web y crea la base **Cloud Firestore** en modo nativo.
2. En **Authentication → Sign-in method**, habilita **Anónimo** y **Correo electrónico/contraseña**. El acceso anónimo ocurre en segundo plano cuando se envía un formulario.
3. En **Authentication → Users**, crea tu cuenta de administración y copia su **UID**. En **Firestore Database → Datos**, crea la colección `admins` y un documento cuyo ID sea exactamente ese UID. Añade el campo `role` de tipo cadena con valor `admin`. Las reglas usan la existencia del documento para dar acceso.
4. Copia `.env.example` a `.env.local` y completa los cuatro valores con la configuración web del proyecto. Este archivo se queda en tu equipo. Usa la configuración web del SDK, sin claves de cuenta de servicio.
5. Publica las reglas con los comandos de abajo. La etiqueta **Modo local** al pie de la página indica que la app está conectada al emulador. Si tienes reglas en uso en un proyecto existente, integra las reglas de `admins` y `tickets` con las de tus otras colecciones antes de publicarlas.

```sh
npx firebase login
npx firebase deploy --only firestore:rules --project TU_ID_DE_PROYECTO
npm run build
npx firebase deploy --only hosting --project TU_ID_DE_PROYECTO
```

El último comando muestra el enlace de Firebase Hosting. Comparte la URL principal para recibir solicitudes y usa la misma URL con `#panel` para administrar los tickets. Puedes revisar la integración con tu proyecto usando `npm run dev` una vez completada la configuración.

El formulario queda disponible para cualquier persona que tenga el enlace. Las reglas permiten que el público envíe solicitudes y reservan la lectura y edición para los administradores autorizados por UID.

- [Configurar Firebase en una app web](https://firebase.google.com/docs/web/setup)
- [Habilitar el acceso anónimo](https://firebase.google.com/docs/auth/web/anonymous-auth)
- [Publicar reglas de Firestore](https://firebase.google.com/docs/firestore/security/get-started)
- [Implementar Firebase Hosting](https://firebase.google.com/docs/hosting/quickstart)
