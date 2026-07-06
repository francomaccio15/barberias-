"use strict";
const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs/promises");

const PORT = process.env.PORT || 3001;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "store.json");
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "*";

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

app.get("/api/kv", (req, res) => {
  const prefix = req.query.prefix || "";
  const keys = Object.keys(store).filter((k) => k.startsWith(prefix));
  res.json({ keys });
});

app.get("/api/kv/:key", (req, res) => {
  const key = req.params.key;
  if (!(key in store)) return res.status(404).json({ error: "not found" });
  res.json({ key, value: store[key] });
});

app.put("/api/kv/:key", async (req, res, next) => {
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

app.delete("/api/kv/:key", async (req, res, next) => {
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

loadStore()
  .then(() => {
    app.listen(PORT, () => console.log(`barberia-server escuchando en puerto ${PORT}`));
  })
  .catch((e) => {
    console.error("No se pudo cargar el almacen de datos:", e);
    process.exit(1);
  });
