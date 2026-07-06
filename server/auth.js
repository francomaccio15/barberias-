"use strict";
const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");

const SCRYPT_KEYLEN = 64;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 horas
const VALID_ROLES = new Set(["admin", "empleado"]);

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(":");
  const candidate = crypto.scryptSync(password, salt, SCRYPT_KEYLEN);
  const expected = Buffer.from(hash, "hex");
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function makeAuth({ dataDir, seedAdmins }) {
  const usersFile = path.join(dataDir, "users.json");
  let users = {}; // username -> { passwordHash, role }
  const sessions = new Map(); // token -> { username, role, expiresAt }

  async function load() {
    await fs.mkdir(dataDir, { recursive: true });
    try {
      const raw = await fs.readFile(usersFile, "utf8");
      users = JSON.parse(raw);
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
      users = {};
    }
    if (Object.keys(users).length === 0 && seedAdmins && seedAdmins.length) {
      for (const { username, password } of seedAdmins) {
        users[username] = { passwordHash: hashPassword(password), role: "admin" };
      }
      await save();
      console.log(`Admin(es) inicial(es) creado(s): ${seedAdmins.map((a) => a.username).join(", ")}`);
    }
  }

  async function save() {
    await fs.writeFile(usersFile, JSON.stringify(users), "utf8");
  }

  function login(username, password) {
    const user = users[username];
    if (!user || !verifyPassword(password, user.passwordHash)) return null;
    const token = crypto.randomBytes(32).toString("hex");
    sessions.set(token, { username, role: user.role, expiresAt: Date.now() + SESSION_TTL_MS });
    return { token, role: user.role };
  }

  function verifySession(token) {
    if (!token) return null;
    const session = sessions.get(token);
    if (!session) return null;
    if (session.expiresAt < Date.now()) {
      sessions.delete(token);
      return null;
    }
    return session;
  }

  function logout(token) {
    sessions.delete(token);
  }

  function tokenFromReq(req) {
    const header = req.get("authorization") || "";
    return header.startsWith("Bearer ") ? header.slice(7) : null;
  }

  function middleware(req, res, next) {
    const session = verifySession(tokenFromReq(req));
    if (!session) return res.status(401).json({ error: "no autorizado" });
    req.authUser = session.username;
    req.authRole = session.role;
    next();
  }

  function requireAdmin(req, res, next) {
    if (req.authRole !== "admin") return res.status(403).json({ error: "requiere rol de administrador" });
    next();
  }

  function listEmployees() {
    return Object.entries(users)
      .filter(([, u]) => u.role === "empleado")
      .map(([username]) => username);
  }

  function createEmployee(username, password) {
    if (!username || !password) throw new Error("usuario y contraseña requeridos");
    if (users[username]) throw new Error("ese usuario ya existe");
    users[username] = { passwordHash: hashPassword(password), role: "empleado" };
    return save();
  }

  function deleteEmployee(username) {
    const user = users[username];
    if (!user || user.role !== "empleado") throw new Error("empleado no encontrado");
    delete users[username];
    for (const [token, session] of sessions) {
      if (session.username === username) sessions.delete(token);
    }
    return save();
  }

  return {
    load,
    login,
    logout,
    middleware,
    requireAdmin,
    listEmployees,
    createEmployee,
    deleteEmployee,
    tokenFromReq,
  };
}

module.exports = { makeAuth, hashPassword, VALID_ROLES };
