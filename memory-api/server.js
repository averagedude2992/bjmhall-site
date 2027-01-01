import http from "node:http";
import { randomBytes } from "node:crypto";
import sharp from "sharp";

const PORT = Number(process.env.PORT || 8787);
const REPO = process.env.GITHUB_REPO || "averagedude2992/bjmhall-site";
const PRIVATE_REPO = process.env.GITHUB_PRIVATE_REPO || "averagedude2992/bjmhall-memories-private";
const BASE_BRANCH = process.env.GITHUB_BASE_BRANCH || "main";
const GITHUB_API = process.env.GITHUB_API_URL || "https://api.github.com";
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const MAX_PHOTOS = 3;
const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_MAX = 4;
const ALLOWED_ORIGINS = new Set([
  "https://bjmhall.org",
  "https://www.bjmhall.org",
  "http://127.0.0.1:8765",
  "http://localhost:8765",
  "http://127.0.0.1:8787",
  "http://localhost:8787",
]);

const hits = new Map();

function corsHeaders(origin) {
  const allow = origin && ALLOWED_ORIGINS.has(origin) ? origin : "https://bjmhall.org";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
  };
}

function send(res, status, body, origin) {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...corsHeaders(origin),
  });
  res.end(json);
}

function clientIp(req) {
  const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return forwarded || req.socket.remoteAddress || "unknown";
}

function rateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error("too_large"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function parseMultipart(buffer, contentType) {
  const match = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || "");
  if (!match) throw Object.assign(new Error("bad_form"), { status: 400 });
  const boundary = Buffer.from("--" + (match[1] || match[2]).trim());
  const fields = {};
  const files = [];
  let start = buffer.indexOf(boundary);
  while (start !== -1) {
    const next = buffer.indexOf(boundary, start + boundary.length);
    if (next === -1) break;
    let part = buffer.subarray(start + boundary.length, next);
    if (part.subarray(0, 2).toString() === "\r\n") part = part.subarray(2);
    if (part.subarray(part.length - 2).toString() === "\r\n") part = part.subarray(0, part.length - 2);
    const split = part.indexOf("\r\n\r\n");
    if (split !== -1) {
      const header = part.subarray(0, split).toString("utf8");
      const body = part.subarray(split + 4);
      const nameMatch = /name="([^"]+)"/.exec(header);
      const fileMatch = /filename="([^"]*)"/.exec(header);
      if (nameMatch) {
        const name = nameMatch[1];
        if (fileMatch && fileMatch[1]) {
          files.push({ field: name, filename: fileMatch[1], data: body });
        } else {
          fields[name] = body.toString("utf8");
        }
      }
    }
    start = next;
  }
  return { fields, files };
}

function clean(value, max) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
}

function firstName(name) {
  return clean(name, 80).split(" ")[0] || "a friend";
}

function decadeOf(yearText) {
  const match = String(yearText).match(/(18|19|20)\d{2}/);
  if (!match) return "";
  const year = Number(match[0]);
  return Math.floor(year / 10) * 10 + "s";
}

function looksLikeImage(buf) {
  if (buf.length < 12) return false;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  if (buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return true;
  if (buf.subarray(4, 8).toString() === "ftyp") return true;
  return false;
}

async function compressPhoto(buf) {
  return sharp(buf, { failOn: "truncated", limitInputPixels: 40_000_000 })
    .rotate()
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
}

async function github(path, options = {}) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    const err = new Error("missing_token");
    err.status = 503;
    throw err;
  }
  const res = await fetch(GITHUB_API + path, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + token,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "bjm-memory-api",
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { message: text }; }
  if (!res.ok) {
    const err = new Error("github_error");
    err.status = 502;
    err.httpStatus = res.status;
    err.detail = data && data.message;
    throw err;
  }
  return data;
}

async function readRepoJson(path) {
  try {
    const file = await github(`/repos/${REPO}/contents/${path}?ref=${encodeURIComponent(BASE_BRANCH)}`);
    const raw = Buffer.from(file.content, "base64").toString("utf8");
    return JSON.parse(raw);
  } catch (err) {
    if (err.detail && /Not Found/i.test(err.detail)) return [];
    throw err;
  }
}

async function assertPrivateContactStore() {
  let repo;
  try {
    repo = await github(`/repos/${PRIVATE_REPO}`);
  } catch (err) {
    const missing = new Error("private_store_unavailable");
    missing.status = 503;
    throw missing;
  }
  if (!repo || repo.private !== true) {
    const exposed = new Error("private_store_unavailable");
    exposed.status = 503;
    throw exposed;
  }
}

async function openContactIssue(entry, prUrl, contact, submitter) {
  return github(`/repos/${PRIVATE_REPO}/issues`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: "Memory contact " + entry.id,
      body: [
        "Private contact for a Family Memories submission. Do not copy this into the public site repository or its pull requests.",
        "",
        "- Submission ID: " + entry.id,
        "- Review pull request: " + prUrl,
        "- Submitter: " + submitter,
        "- Contact: " + contact,
      ].join("\n"),
    }),
  });
}

async function discardPublicSubmission(pr, branch) {
  if (pr && pr.number) {
    try {
      await github(`/repos/${REPO}/pulls/${pr.number}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: "closed" }),
      });
    } catch {}
  }
  try {
    await github(`/repos/${REPO}/git/refs/heads/${branch}`, { method: "DELETE" });
  } catch {}
}

async function openMemoryPr(entry, photos) {
  const branch = "memory/" + entry.id;
  const base = await github(`/repos/${REPO}/git/ref/heads/${BASE_BRANCH}`);
  await github(`/repos/${REPO}/git/refs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ref: "refs/heads/" + branch, sha: base.object.sha }),
  });

  async function putFile(path, content, message) {
    let sha;
    try {
      const existing = await github(`/repos/${REPO}/contents/${path}?ref=${encodeURIComponent(branch)}`);
      sha = existing.sha;
    } catch (err) {
      if (!(err.detail && /Not Found/i.test(err.detail))) throw err;
    }
    await github(`/repos/${REPO}/contents/${path}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message,
        content: Buffer.isBuffer(content) ? content.toString("base64") : Buffer.from(content).toString("base64"),
        branch,
        sha,
      }),
    });
  }

  for (let i = 0; i < photos.length; i++) {
    await putFile(entry.photos[i], photos[i], "Add memory photo " + entry.id);
  }
  await putFile("memories/" + entry.id + ".json", JSON.stringify(entry, null, 2) + "\n", "Add memory " + entry.id);

  const index = await readRepoJson("memories/index.json");
  const next = [entry, ...index.filter((item) => item && item.id !== entry.id)];
  await putFile("memories/index.json", JSON.stringify(next, null, 2) + "\n", "List memory " + entry.id);

  const titleNames = entry.names || "Family memory";
  const titleYear = entry.year || "year unknown";
  const pr = await github(`/repos/${REPO}/pulls`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: `Memory: ${titleNames}, ${titleYear} (from ${entry.sharedBy})`,
      head: branch,
      base: BASE_BRANCH,
      body: [
        "A family memory was submitted for review. It will appear on the memory wall only after this pull request is merged.",
        "",
        "- Submission ID: " + entry.id,
        "- Names: " + (entry.names || "(none)"),
        "- Year: " + (entry.year || "(none)"),
        "- Occasion: " + (entry.occasion || "(none)"),
        "- Shared by: " + entry.sharedBy,
        "",
        "Contact details are stored privately under this submission ID. They are not in this pull request.",
        "",
        entry.memory ? "Memory:\n" + entry.memory : "No written memory; photo only.",
      ].join("\n"),
    }),
  });
  return pr;
}

async function handleSubmit(req, res, origin) {
  if (rateLimited(clientIp(req))) {
    send(res, 429, { ok: false, error: "Please wait a while before sending another memory." }, origin);
    return;
  }
  const raw = await readBody(req, 32 * 1024 * 1024);
  const { fields, files } = parseMultipart(raw, req.headers["content-type"]);

  if (clean(fields.website, 200)) {
    send(res, 200, { ok: true }, origin);
    return;
  }

  const names = clean(fields.names, 120);
  const year = clean(fields.year, 40);
  const occasion = clean(fields.occasion, 120);
  const memory = String(fields.memory || "").trim().slice(0, 2000);
  const submitter = clean(fields.submitter, 80);
  const contact = clean(fields.contact, 120);
  const rights = fields.rights === "yes";
  const happy = fields.happy === "yes";
  const photosIn = files.filter((f) => f.field === "photos" && f.data && f.data.length);

  if (!submitter || !contact || !rights || !happy) {
    send(res, 400, { ok: false, error: "Please add your name, a way to reach you, and both checkboxes." }, origin);
    return;
  }
  if (!photosIn.length && memory.length < 8) {
    send(res, 400, { ok: false, error: "Please add a photo or a short memory." }, origin);
    return;
  }
  if (photosIn.length > MAX_PHOTOS) {
    send(res, 400, { ok: false, error: "Please send no more than 3 photos." }, origin);
    return;
  }

  const photos = [];
  for (const file of photosIn) {
    if (file.data.length > MAX_PHOTO_BYTES) {
      send(res, 400, { ok: false, error: "Each photo must be 10 MB or smaller." }, origin);
      return;
    }
    if (!looksLikeImage(file.data)) {
      send(res, 400, { ok: false, error: "Please send photos only (JPEG, PNG, or WebP)." }, origin);
      return;
    }
    try {
      photos.push(await compressPhoto(file.data));
    } catch {
      send(res, 400, { ok: false, error: "One of the photos could not be read. Please try another photo." }, origin);
      return;
    }
  }

  const id = new Date().toISOString().slice(0, 10).replace(/-/g, "") + "-" + randomBytes(3).toString("hex");
  const entry = {
    id,
    names,
    year,
    decade: decadeOf(year),
    occasion,
    memory,
    sharedBy: firstName(submitter),
    photos: photos.map((_, i) => `images/memories/${id}-${i + 1}.jpg`),
    submittedAt: new Date().toISOString(),
  };

  await assertPrivateContactStore();
  const branch = "memory/" + entry.id;
  let pr = null;
  try {
    pr = await openMemoryPr(entry, photos);
    await openContactIssue(entry, pr.html_url, contact, submitter);
  } catch (err) {
    await discardPublicSubmission(pr, branch);
    throw err;
  }
  send(res, 200, { ok: true }, origin);
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || "";
  try {
    if (req.method === "OPTIONS") {
      res.writeHead(204, corsHeaders(origin));
      res.end();
      return;
    }
    if (req.method === "GET" && (req.url === "/" || req.url === "/health")) {
      send(res, 200, { ok: true, service: "bjm-memory-api" }, origin);
      return;
    }
    if (req.method === "POST" && req.url === "/api/memories") {
      await handleSubmit(req, res, origin);
      return;
    }
    send(res, 404, { ok: false, error: "Not found" }, origin);
  } catch (err) {
    const status = err.status || 500;
    const message = status === 503
      ? "The memory form is not connected yet. Please email bjmhall@outlook.com."
      : "The memory could not be sent. Please try again or email bjmhall@outlook.com.";
    send(res, status, { ok: false, error: message }, origin);
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("memory api on " + PORT);
});
