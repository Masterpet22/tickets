# Mesa de ayuda

El formulario requiere un enlace de acceso personal. El nombre se asigna automáticamente y cada persona escribe solo el asunto y la descripción. Recibe un código después de que Firebase confirma el guardado. En el panel privado puedes buscar tickets y cambiar su estado a **Nuevo**, **En curso** o **Resuelto**.

## Enlaces de producción

- [Página de acceso en GitHub Pages](https://masterpet22.github.io/tickets/)
- [Panel privado en GitHub Pages](https://masterpet22.github.io/tickets/#panel)
- [Sitio alternativo en Firebase Hosting](https://tickets-4fccf.web.app/)

El proyecto activo es `tickets-4fccf`. Con el archivo `.env.local` de este equipo, `npm run dev` también usa ese proyecto. Usa el modo de prueba de abajo para trabajar con datos locales.

GitHub Actions publica la rama `main` en GitHub Pages. El flujo usa los cuatro valores `VITE_FIREBASE_*` de `.env.example` configurados como secretos del repositorio. Son los valores del SDK web de Firebase. La compilación los incluye para conectar el navegador a Firebase. Las reglas de Firestore controlan quién puede leer y editar los tickets.

## Enlaces para solicitantes

En el **Panel privado**, despliega **Enlaces de acceso** y pulsa **Copiar enlace** junto al nombre. Envíalo en privado a esa persona. Cualquiera que tenga el enlace puede enviar solicitudes a nombre de esa persona. Para desactivarlo, cambia el campo `active` a `false` en su documento de la colección `requesterLinks`.

Para dar acceso a otra persona, crea un documento en `requesterLinks` con un ID aleatorio de 48 caracteres hexadecimales en minúscula y los campos `name` (texto) y `active` (booleano, `true`). Puedes generar el ID con `node -e "console.log(require('node:crypto').randomBytes(24).toString('hex'))"`. El panel muestra los enlaces activos.

## Prueba local

Usa Node.js 22.12 o posterior y Java 21 o posterior para Firestore Emulator.

1. Ejecuta `npm install`.
2. En una terminal, ejecuta `npm run emulators` y déjala abierta.
3. En otra terminal, ejecuta `npm run demo:setup` para habilitar un administrador de prueba. En PowerShell, ejecuta `$env:VITE_USE_FIREBASE_EMULATORS = 'true'` antes de `npm run dev`. Cierra esa terminal al terminar para que el ajuste no se use en futuras compilaciones.
4. Abre el enlace personal impreso por `npm run demo:setup` y envía una solicitud. Para el **Panel privado**, usa el correo y la contraseña que imprimió el mismo comando.

El modo local usa Firebase Emulator Suite cuando el servidor de desarrollo se ejecuta sin configuración de Firebase. Los datos de esa sesión se pierden al detener los emuladores salvo que uses las opciones de importación y exportación de Firebase.

## Vincula otro proyecto de Firebase

1. En la consola de Firebase, crea o selecciona un proyecto, registra una aplicación web y crea la base **Cloud Firestore** en modo nativo.
2. En **Authentication → Sign-in method**, habilita **Anónimo** y **Correo electrónico/contraseña**. El acceso anónimo ocurre en segundo plano al abrir un enlace personal.
3. En **Authentication → Users**, crea tu cuenta de administración y copia su **UID**. En **Firestore Database → Datos**, crea la colección `admins` y un documento cuyo ID sea exactamente ese UID. Añade el campo `role` de tipo cadena con valor `admin`. Las reglas usan la existencia del documento para dar acceso.
4. Copia `.env.example` a `.env.local` y completa los cuatro valores con la configuración web del proyecto. Este archivo se queda en tu equipo. Usa la configuración web del SDK, sin claves de cuenta de servicio.
5. Publica las reglas con los comandos de abajo. La etiqueta **Modo local** al pie de la página indica que la app está conectada al emulador. Si tienes reglas en uso en un proyecto existente, integra las reglas de `admins`, `requesterLinks` y `tickets` con las de tus otras colecciones antes de publicarlas.

```sh
npx firebase login
npx firebase deploy --only firestore:rules --project TU_ID_DE_PROYECTO
npm run build
npx firebase deploy --only hosting --project TU_ID_DE_PROYECTO
```

El último comando muestra el enlace de Firebase Hosting. Usa la URL con `#panel` para administrar los tickets y copiar los enlaces personales. Puedes revisar la integración con tu proyecto usando `npm run dev` una vez completada la configuración.

- [Configurar Firebase en una app web](https://firebase.google.com/docs/web/setup)
- [Habilitar el acceso anónimo](https://firebase.google.com/docs/auth/web/anonymous-auth)
- [Publicar reglas de Firestore](https://firebase.google.com/docs/firestore/security/get-started)
- [Implementar Firebase Hosting](https://firebase.google.com/docs/hosting/quickstart)
