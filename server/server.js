"use strict";
const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs/promises");
const { makeAuth } = require("./auth");

const PORT = process.env.PORT || 3001;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "store.json");
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "*";

// Semilla de administrador inicial: solo se usa la primera vez que se
// arranca el servidor (si todavía no existe ningún admin guardado).
// Configurar por variables de entorno, nunca hardcodear credenciales acá.
const seedAdmins =
  process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD
    ? [{ username: process.env.ADMIN_USERNAME, password: process.env.ADMIN_PASSWORD }]
    : [];
const auth = makeAuth({ dataDir: DATA_DIR, seedAdmins });

let store = {};
let writeQueue = Promise.resolve();

async function loadStore() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    store = JSON.parse(raw);
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
    store = {};
  }
}

function persist() {
  writeQueue = writeQueue.then(() => fs.writeFile(DATA_FILE, JSON.stringify(store), "utf8"));
  return writeQueue;
}

const app = express();
app.use(cors({ origin: ALLOWED_ORIGIN }));
app.use(express.json({ limit: "15mb" }));

app.get("/api/health", (req, res) => res.json({ ok: true }));

app.post("/api/login", (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== "string" || typeof password !== "string") {
    return res.status(400).json({ error: "usuario y contraseña requeridos" });
  }
  const session = auth.login(username, password);
  if (!session) return res.status(401).json({ error: "usuario o contraseña incorrectos" });
  res.json({ token: session.token, username, role: session.role });
});

app.post("/api/logout", (req, res) => {
  const token = auth.tokenFromReq(req);
  if (token) auth.logout(token);
  res.json({ ok: true });
});

app.get("/api/me", auth.middleware, (req, res) => {
  res.json({ username: req.authUser, role: req.authRole });
});

app.get("/api/admin/employees", auth.middleware, auth.requireAdmin, (req, res) => {
  res.json({ employees: auth.listEmployees() });
});

app.post("/api/admin/employees", auth.middleware, auth.requireAdmin, async (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== "string" || typeof password !== "string" || !username.trim() || !password) {
    return res.status(400).json({ error: "usuario y contraseña requeridos" });
  }
  try {
    await auth.createEmployee(username.trim(), password);
    res.json({ username: username.trim() });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.delete("/api/admin/employees/:username", auth.middleware, auth.requireAdmin, async (req, res) => {
  try {
    await auth.deleteEmployee(req.params.username);
    res.json({ ok: true });
  } catch (e) {
    res.status(404).json({ error: e.message });
  }
});

app.get("/api/kv", auth.middleware, (req, res) => {
  const prefix = req.query.prefix || "";
  const keys = Object.keys(store).filter((k) => k.startsWith(prefix));
  res.json({ keys });
});

app.get("/api/kv/:key", auth.middleware, (req, res) => {
  const key = req.params.key;
  if (!(key in store)) return res.status(404).json({ error: "not found" });
  res.json({ key, value: store[key] });
});

app.put("/api/kv/:key", auth.middleware, async (req, res, next) => {
  const key = req.params.key;
  const value = req.body && req.body.value;
  if (typeof value !== "string") return res.status(400).json({ error: "value must be a string" });
  store[key] = value;
  try {
    await persist();
    res.json({ key, value });
  } catch (e) {
    next(e);
  }
});

app.delete("/api/kv/:key", auth.middleware, auth.requireAdmin, async (req, res, next) => {
  const key = req.params.key;
  delete store[key];
  try {
    await persist();
    res.json({ key, deleted: true });
  } catch (e) {
    next(e);
  }
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "internal error" });
});

Promise.all([loadStore(), auth.load()])
  .then(() => {
    app.listen(PORT, () => console.log(`barberia-server escuchando en puerto ${PORT}`));
  })
  .catch((e) => {
    console.error("No se pudo iniciar el servidor:", e);
    process.exit(1);
  });
