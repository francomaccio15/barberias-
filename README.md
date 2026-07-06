# La Navaja — Gestión de Barbería

Sistema propio de gestión para barbería. Frontend de un solo archivo HTML (JavaScript puro, sin frameworks ni build) + un backend mínimo propio para persistencia real y acceso de administradores.

## Archivos principales

- [`barberia-crm.html`](barberia-crm.html) — la app completa (UI + lógica + estilos).
- [`server/`](server/) — backend de persistencia y autenticación (Node/Express).

## Acceso de administradores y empleados

El panel está protegido: hay que iniciar sesión antes de ver cualquier dato. Hay dos roles:

- **admin**: acceso completo, incluyendo el módulo **Empleados** (crear/eliminar cuentas de empleados) y **Reiniciar base de datos**.
- **empleado**: usa el CRM normalmente (clientes, agenda, cortes, consultas) pero no ve el módulo de Empleados ni puede reiniciar la base — el backend rechaza esas acciones (403) aunque se intente saltear la interfaz.

Detalles:

- El primer arranque del backend en un servidor nuevo crea el primer administrador a partir de las variables de entorno `ADMIN_USERNAME` y `ADMIN_PASSWORD` (una única vez — si ya existe algún usuario guardado, estas variables se ignoran).
- Los administradores crean empleados desde el panel (**Empleados → + Nuevo empleado**), definiendo usuario y contraseña para cada uno.
- Las contraseñas se guardan hasheadas (`scrypt`, con sal aleatoria por usuario) en `server/data/users.json`, nunca en texto plano.
- El login devuelve un token de sesión válido por 12 horas, que protege también la API de datos (`/api/kv/*`) — sin token válido, la API responde 401. Al eliminar un empleado, su sesión activa se invalida al instante.

## Secciones

- **Panel** — resumen: clientes, turnos de hoy, cortes e ingresos del mes, próximas citas.
- **Clientes** — ficha del cliente con pestañas: Ficha, Historial de cortes, Galería (comparación de fotos) y Turnos.
- **Agenda** — turnos con filtros (próximos / hoy / pasados / todos) y estados.
- **Consultas** — reportes rápidos (frecuentes, inactivos, ingresos, etc.).

## Datos y persistencia

- Modelo: `clients`, `haircuts`, `appointments`, `barbers`.
- El frontend guarda todo a través de `window.storage` (contrato `get/set/delete/list`), definido en un adaptador embebido en `barberia-crm.html` que habla con el backend en `/api/kv` (o la URL que indique `window.BARBERIA_API_ROOT`, o el query param `?apiRoot=`).
- El backend (`server/`) guarda ese almacén clave-valor en un archivo JSON en disco (`server/data/store.json`), sobrevive a reinicios del servidor.
- Las imágenes se comprimen a dataURL y se guardan bajo claves `barberia:img:`; los metadatos bajo `barberia:meta:v1`.
- Botón de **Exportar copia (JSON)** para respaldo manual, además del backup en disco del backend.
- Si el backend no responde al arrancar, la app **no** carga datos de ejemplo por las dudas (para no pisar datos reales por un corte de red pasajero) — muestra un aviso para reintentar.

## Despliegue

Frontend servido de forma estática en `http://76.13.112.206/static/barberia-crm.html` (vía nginx).

Backend (`server/`) para correr en el mismo servidor, la primera vez con las credenciales del primer administrador:

```bash
cd server
npm install
PORT=3001 ALLOWED_ORIGIN=http://76.13.112.206 ADMIN_USERNAME=<usuario> ADMIN_PASSWORD=<contraseña> npm start
```

Una vez creado ese primer administrador queda guardado en `server/data/users.json`; en arranques posteriores ya no hace falta pasar `ADMIN_USERNAME`/`ADMIN_PASSWORD` (y conviene no dejarlos en variables de entorno permanentes). Los empleados se agregan después desde el propio panel, con la cuenta de administrador.

Para que persista entre reinicios del servidor, correrlo con un supervisor de procesos (ej. `pm2 start server.js --name barberia-server` o un servicio de `systemd`).

Agregar en la configuración de nginx un proxy para que el HTML pueda llamar a `/api` en el mismo origen (evita CORS):

```nginx
location /api/ {
    proxy_pass http://127.0.0.1:3001/api/;
    proxy_set_header Host $host;
}
```

## Desarrollo local

Hay dos configuraciones en `.claude/launch.json`:

- `barberia-backend` — corre `server/server.js` en el puerto 3001, con un administrador de prueba (`devadmin` / `devadmin123`, solo para desarrollo local).
- `barberia-static` — sirve los archivos estáticos del proyecto en el puerto 8090 (`scripts/dev-static-server.js`).

Con ambos corriendo, abrir `http://localhost:8090/barberia-crm.html?apiRoot=http://localhost:3001/api` y entrar con `devadmin` / `devadmin123` para probar con persistencia y login reales en local.

Sin ningún backend disponible, la app no puede arrancar (ya no hay modo "solo memoria"); asegurate de tener el backend corriendo, aunque sea local, para desarrollar.
