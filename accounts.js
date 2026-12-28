const express = require("express");
const { randomBytes, scrypt, timingSafeEqual, createHash } = require("node:crypto");
const { promisify } = require("node:util");
const derive = promisify(scrypt);
const digest = value => createHash("sha256").update(value).digest();

module.exports = function accounts(app) {
  const api = express.Router();
  app.use("/api/points", api);
  const file = process.env.POINTS_DB || (process.env.RAILWAY_VOLUME_MOUNT_PATH && require("node:path").join(process.env.RAILWAY_VOLUME_MOUNT_PATH, "points.sqlite"));
  const secret = process.env.ADMIN_PASSWORD;
  const missing = [];
  if (!file) missing.push("a persistent volume mounted at /data");
  if (!secret) missing.push("the ADMIN_PASSWORD service variable");
  const error = missing.length ? "Accounts unavailable. The site owner needs to add " +
    missing.join(" and ") + " in Railway and redeploy." : null;
  api.get("/status", (req,res) => res.set("Cache-Control","no-store").json({error}));
  if (error) {
    api.use((req, res) => res.status(503).json({error}));
    return;
  }
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE IF NOT EXISTS players (
    name TEXT PRIMARY KEY, salt TEXT NOT NULL, hash BLOB NOT NULL,
    points INTEGER NOT NULL DEFAULT 0 CHECK(points BETWEEN 0 AND 1000000000)
  )`);
  const sessions = new Map();
  const attempts = new Map();
  setInterval(() => {
    attempts.clear();
    for (const [id, session] of sessions) if (session.until <= Date.now()) sessions.delete(id);
  }, 60000).unref();

  api.use(express.json({limit:"2kb"}));
  api.use((req,res,next) => {
    res.set("Cache-Control","no-store");
    if (!req.is("application/json") || !req.body) return res.sendStatus(400);
    next();
  });
  function limited(req,res,next) {
    const count = (attempts.get(req.ip) || 0) + 1;
    attempts.set(req.ip,count);
    if (count > 20) return res.status(429).json({error:"Please wait a minute before trying again."});
    next();
  }
  function issue(res,name) {
    const token = randomBytes(32).toString("hex");
    sessions.set(token,{name,until:Date.now() + (name ? 3600000 : 300000)});
    res.json({token,name});
  }
  const denied = res => res.status(401).json({error:"Sign-in failed or session expired."});
  api.post("/admin",limited,(req,res) => {
    const password = req.body.password;
    if (typeof password !== "string" || !timingSafeEqual(digest(password),digest(secret))) return denied(res);
    issue(res,null);
  });
  api.post(["/register","/login"],limited,async (req,res) => {
    const {name,password} = req.body;
    if (typeof name !== "string" || !/^[a-z0-9_]{3,24}$/i.test(name) ||
        typeof password !== "string" || password.length < 8 || password.length > 128)
      return res.status(400).json({error:"Use 3–24 letters, numbers or underscores and an 8–128 character password."});
    const user = name.toLowerCase();
    const entry = db.prepare("SELECT salt,hash FROM players WHERE name=?").get(user);
    const salt = entry?.salt || randomBytes(16).toString("hex");
    const hash = await derive(password,salt,64);
    if (req.path === "/register") {
      const result = db.prepare("INSERT OR IGNORE INTO players(name,salt,hash) VALUES(?,?,?)").run(user,salt,hash);
      if (!result.changes) return res.status(409).json({error:"Username unavailable."});
    } else if (!entry || !timingSafeEqual(hash,entry.hash)) return denied(res);
    issue(res,user);
  });
  api.use((req,res,next) => {
    const token = req.get("Authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
    const session = sessions.get(token);
    if (!session || session.until <= Date.now()) return denied(res);
    if (req.path === "/logout") {
      sessions.delete(token);
      return res.json({});
    }
    req.player = session.name;
    next();
  });
  api.post("/balance",(req,res) => {
    if (!req.player) return denied(res);
    res.json(db.prepare("SELECT points FROM players WHERE name=?").get(req.player));
  });
  api.post("/players",(req,res) => {
    if (req.player !== null) return denied(res);
    res.json(db.prepare("SELECT name,points FROM players ORDER BY name").all());
  });
  api.post(["/grant","/play"],(req,res) => {
    const grant = req.path === "/grant";
    if (grant !== (req.player === null)) return denied(res);
    const name = grant ? req.body.name : req.player;
    const amount = req.body.amount;
    if (typeof name !== "string" || !Number.isSafeInteger(amount) || amount < 1 || amount > 1000000)
      return res.status(400).json({error:"Enter a whole amount from 1 to 1,000,000."});
    const row = db.prepare(`UPDATE players SET points=points+?
      WHERE name=? AND points+? BETWEEN 0 AND 1000000000 RETURNING points`)
      .get(grant ? amount : -amount,name,grant ? amount : -amount);
    if (!row) return res.status(409).json({error:"Check the account and available points."});
    res.json(row);
  });
  api.use((err,req,res,next) => res.status(400).json({error:"Could not process request."}));
};
