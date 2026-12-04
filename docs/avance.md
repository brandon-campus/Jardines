# Avance del Proyecto - Jardín Maternal

_Última actualización: 1 de diciembre de 2026_

## Estado actual

Aplicación SaaS multi-tenant para jardines maternales. **React + Vite** en el frontend y **Supabase** como backend (autenticación, base de datos, RLS, Realtime y la función `admin-actions`).

* **Producción:** https://jardines-inky.vercel.app
* **Repositorio:** https://github.com/brandon-campus/Jardines (rama `main`)
* **Proyecto Supabase:** `Jardines` (`enghmaiixdtsjpmnyojk`)
* **Roles:** `superadmin`, `admin_jardin` (directora), `docente` y `familia`

> **Pendiente de subir:** los cambios de la sección "Diciembre 2026" compilan y el build pasa, pero todavía no están commiteados ni probados en un celular.

## Historial de cambios

### Diciembre 2026 (sin commitear)

* **Errores al crear usuarios:** en lugar de "Edge Function returned a non-2xx status code" se muestra el motivo real en castellano (correo repetido o inválido, sesión vencida, etc.). La lógica está en `src/lib/adminActions.ts`.
* **Contraseña mínima:** el formulario exige 6 caracteres antes de enviar. Es la causa probable de las altas que fallaban (se intentó con "1994").
* **Reemplazo de docente:** el cliente no podía completarlo porque fallaba el alta de la docente nueva. No requirió cambios propios.
* **Cartel de notificaciones:** se cierra al tocar afuera, con la ✕ o con la campanita. Tocar una notificación la marca como leída y abre su sección.
* **Mensajes de familias a la docente:** el aviso dice de qué familia es ("Mensaje de la familia de Hugo Pintos") y muestra el comienzo del texto. Tocarlo abre esa conversación. La lista muestra todas las familias de las salas de la docente (también las que no escribieron), ordenadas por el último mensaje, con un contador rojo de mensajes nuevos y hace cuánto llegó el último ("Hace 5 min", "Ayer 19:30"). El contador se borra recién al abrir esa conversación (antes se marcaban todos como leídos al entrar a la pestaña), y en ese momento también se marcan como leídos los avisos de la campanita de esa conversación. La docente también puede escribirle primero a una familia que todavía no le escribió.
* **Botón "Salir":** en los paneles de directora y superadmin se reemplazó el emoji 🚪 (se veía como un cuadrado) por un ícono con texto.

### Noviembre 2026 (commit `8b0e59c`)

* **Campanita de notificaciones:** las notificaciones para otro usuario fallaban en silencio, porque `insert().select()` choca con RLS (cada usuario solo lee las propias). Se crean para mensajes en ambos sentidos, videos y reportes diarios. Las docentes dadas de baja ya no reciben avisos.
* **Baja y reemplazo de docente:** al dar de baja se elige quién la reemplaza (docente nueva, una existente o nadie). La reemplazante recibe las salas, los niños y el historial de mensajes.
* **Permisos de la directora (Supabase):** se agregó la política `Admin actualiza usuarios de su jardin` en `profiles`. Antes, las bajas y ediciones hechas por la directora no se guardaban, aunque la app mostraba éxito.
* **Acceso del cliente:** se restableció la contraseña de la cuenta superadmin de Jorge Santos.

### Octubre 2026

* Notificaciones del navegador (`usePushNotifications`).
* Las cuentas dadas de baja no pueden entrar. Dar de baja a una familia desactiva también a su hijo/a, y reactivarla lo reactiva.
* La docente debe elegir una sala específica al publicar un video.
* Se quitaron los contadores del encabezado de la docente.

### Septiembre 2026

* **Registro diario:** mamadera (hora y ml de cada toma, con total) y "cómo lo hizo" para pis y popó (solo/a, con ayuda, en pañal). Se ve también en los historiales y en la vista de la familia, junto con la foto del día.
* **Avisos:** se agregaron notificaciones a docentes por mensajes de familias y a familias por videos nuevos.
* **Salas:** la docente ve solo los niños y videos de sus salas.
* **Panel de la directora:** opción "Mostrar dados de baja".
* Avatares infantiles según sala y sexo.

### Agosto 2026

* **Mensajería:** hilos por niño para la docente, chat a pantalla completa para la familia y destinatario asignado automáticamente.
* **Tiempo real:** mensajes y notificaciones llegan sin recargar.
* **Panel de la directora:** foto de usuario, edición de docentes y salas, alta y baja de niños.
* **Historial de la docente:** filtrado por sus salas.

## Pendientes

### Para cerrar lo actual
1. Commitear y subir los cambios de diciembre.
2. Probar en producción con usuarios de prueba de un mismo jardín:
   * Alta de docente y de familia, con contraseña de 6 caracteres o más.
   * Reemplazo de docente: la nueva ve las salas, niños y mensajes, y la anterior no puede entrar.
   * Campanita: mensajes en ambos sentidos y video nuevo, sin recargar.
   * Cierre del cartel de notificaciones en un celular.
3. Confirmar que el superadmin (Jorge Santos) pudo ingresar con la contraseña nueva.

### Limitaciones conocidas
* No hay pantalla para cambiar ni recuperar la contraseña.
* Al editar un usuario no se puede cambiar el correo ni la contraseña (requiere una acción nueva en `admin-actions`).
* El login muestra "Usuario o contraseña incorrectos" ante cualquier error.
* La edición de familias y la configuración del jardín figuran como "disponible pronto".
* Las notificaciones del sistema solo funcionan con la app abierta y no aparecen en Chrome para Android (la campanita sí). Recibir avisos con la app cerrada requiere Web Push y un service worker.

## Notas técnicas

* **Los archivos `.sql` del repo no reflejan la base real:** por ejemplo, no incluyen la columna `profiles.activo` ni la política nueva. Conviene consultar la base antes de asumir el esquema.
* **El proyecto de Supabase puede hibernar:** en ese estado las consultas fallan con error de autenticación de Postgres hasta que despierta.
* **Alcance original:** ver `docs/documentomaestro.md`.
