"use strict";
const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");

const SCRYPT_KEYLEN = 64;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 horas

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
  const adminsFile = path.join(dataDir, "admins.json");
  let admins = {}; // username -> { passwordHash }
  const sessions = new Map(); // token -> { username, expiresAt }

  async function load() {
    await fs.mkdir(dataDir, { recursive: true });
    try {
      const raw = await fs.readFile(adminsFile, "utf8");
      admins = JSON.parse(raw);
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
      admins = {};
    }
    if (Object.keys(admins).length === 0 && seedAdmins && seedAdmins.length) {
      for (const { username, password } of seedAdmins) {
        admins[username] = { passwordHash: hashPassword(password) };
      }
      await save();
      console.log(`Admin(es) inicial(es) creado(s): ${seedAdmins.map((a) => a.username).join(", ")}`);
    }
  }

  async function save() {
    await fs.writeFile(adminsFile, JSON.stringify(admins), "utf8");
  }

  function login(username, password) {
    const admin = admins[username];
    if (!admin || !verifyPassword(password, admin.passwordHash)) return null;
    const token = crypto.randomBytes(32).toString("hex");
    sessions.set(token, { username, expiresAt: Date.now() + SESSION_TTL_MS });
    return token;
  }

  function verifyToken(token) {
    if (!token) return null;
    const session = sessions.get(token);
    if (!session) return null;
    if (session.expiresAt < Date.now()) {
      sessions.delete(token);
      return null;
    }
    return session.username;
  }

  function logout(token) {
    sessions.delete(token);
  }

  function middleware(req, res, next) {
    const header = req.get("authorization") || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    const username = verifyToken(token);
    if (!username) return res.status(401).json({ error: "no autorizado" });
    req.adminUsername = username;
    next();
  }

  return { load, login, verifyToken, logout, middleware };
}

module.exports = { makeAuth, hashPassword };
