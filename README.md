# La Navaja — Gestión de Barbería

Sistema propio de gestión para barbería. Frontend de un solo archivo HTML (JavaScript puro, sin frameworks ni build) + un backend mínimo propio para persistencia real.

## Archivos principales

- [`barberia-crm.html`](barberia-crm.html) — la app completa (UI + lógica + estilos).
- [`server/`](server/) — backend de persistencia (Node/Express).

## Secciones

- **Panel** — resumen: clientes, turnos de hoy, cortes e ingresos del mes, próximas citas.
- **Clientes** — ficha del cliente con pestañas: Ficha, Historial de cortes, Galería (comparación de fotos) y Turnos.
- **Agenda** — turnos con filtros (próximos / hoy / pasados / todos) y estados.
- **Consultas** — reportes rápidos (frecuentes, inactivos, ingresos, etc.).

## Datos y persistencia

- Modelo: `clients`, `haircuts`, `appointments`, `barbers`.
- El frontend guarda todo a través de `window.storage` (contrato `get/set/delete/list`), definido en un adaptador embebido en `barberia-crm.html` que habla con el backend en `/api/kv` (o la URL que indique `window.BARBERIA_API_BASE`, o el query param `?apiBase=`).
- El backend (`server/`) guarda ese almacén clave-valor en un archivo JSON en disco (`server/data/store.json`), sobrevive a reinicios del servidor.
- Las imágenes se comprimen a dataURL y se guardan bajo claves `barberia:img:`; los metadatos bajo `barberia:meta:v1`.
- Botón de **Exportar copia (JSON)** para respaldo manual, además del backup en disco del backend.
- Si el backend no responde al arrancar, la app **no** carga datos de ejemplo por las dudas (para no pisar datos reales por un corte de red pasajero) — muestra un aviso para reintentar.

⚠️ **Limitación conocida:** la API no tiene autenticación todavía. Cualquiera que llegue a `/api/kv` puede leer o modificar los datos. Es aceptable para un uso interno/de un solo local, pero antes de exponerlo más ampliamente conviene sumar un login o al menos una clave compartida.

## Despliegue

Frontend servido de forma estática en `http://76.13.112.206/static/barberia-crm.html` (vía nginx).

Backend (`server/`) para correr en el mismo servidor:

```bash
cd server
npm install
PORT=3001 ALLOWED_ORIGIN=http://76.13.112.206 npm start
```

Para que persista entre reinicios del servidor, correrlo con un supervisor de procesos (ej. `pm2 start server.js --name barberia-server` o un servicio de `systemd`).

Agregar en la configuración de nginx un proxy para que el HTML pueda llamar a `/api/kv` en el mismo origen (evita CORS):

```nginx
location /api/ {
    proxy_pass http://127.0.0.1:3001/api/;
    proxy_set_header Host $host;
}
```

## Desarrollo local

Hay dos configuraciones en `.claude/launch.json`:

- `barberia-backend` — corre `server/server.js` en el puerto 3001.
- `barberia-static` — sirve los archivos estáticos del proyecto en el puerto 8090 (`scripts/dev-static-server.js`).

Con ambos corriendo, abrir `http://localhost:8090/barberia-crm.html?apiBase=http://localhost:3001/api/kv` para probar con persistencia real local.

Sin ningún backend disponible, la app no puede arrancar (ya no hay modo "solo memoria"); asegurate de tener el backend corriendo, aunque sea local, para desarrollar.
