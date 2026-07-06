# La Navaja — Gestión de Barbería

Sistema propio de gestión para barbería. Aplicación de un solo archivo HTML (JavaScript puro, sin frameworks ni build).

## Archivo principal

- [`barberia-crm.html`](barberia-crm.html) — la app completa (UI + lógica + estilos).

## Secciones

- **Panel** — resumen: clientes, turnos de hoy, cortes e ingresos del mes, próximas citas.
- **Clientes** — ficha del cliente con pestañas: Ficha, Historial de cortes, Galería (comparación de fotos) y Turnos.
- **Agenda** — turnos con filtros (próximos / hoy / pasados / todos) y estados.
- **Consultas** — reportes rápidos (frecuentes, inactivos, ingresos, etc.).

## Datos y persistencia

- Modelo: `clients`, `haircuts`, `appointments`, `barbers`.
- Persiste mediante la API `window.storage` que debe inyectar el entorno donde corre.
- Sin `window.storage`, funciona en **modo vista previa**: los datos se reinician al recargar.
- Las imágenes se comprimen a dataURL y se guardan bajo claves `barberia:img:`; los metadatos bajo `barberia:meta:v1`.
- Botón de **Exportar copia (JSON)** para respaldo manual.

## Despliegue

Servido de forma estática en `http://76.13.112.206/static/barberia-crm.html`.

## Desarrollo

Al ser un único archivo estático, se puede abrir directamente en el navegador para probar (correrá en modo vista previa, sin persistencia).
