const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 4173;
const DATABASE_PATH = path.join(ROOT, "database.json");
const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
};

let database;

async function loadDatabase() {
  const contents = await fs.readFile(DATABASE_PATH, "utf8");
  return JSON.parse(contents);
}

function sendJson(response, status, value) {
  response.writeHead(status, {
    "Cache-Control": "no-store",
    "Content-Type": MIME_TYPES[".json"],
    "X-Content-Type-Options": "nosniff",
  });
  response.end(JSON.stringify(value));
}

async function sendFile(response, filePath, status = 200) {
  const contents = await fs.readFile(filePath);
  const extension = path.extname(filePath).toLowerCase();
  response.writeHead(status, {
    "Cache-Control": [".html", ".js", ".css"].includes(extension) ? "no-cache" : "public, max-age=3600",
    "Content-Type": MIME_TYPES[extension] || "application/octet-stream",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(contents);
}

function sendNotFound(response, pathname) {
  const safePath = pathname.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
  const body = `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#faf8f4"><title>404 — страница не найдена | МУЗМАГ</title><link rel="stylesheet" href="/styles.css"></head>
<body class="error-page"><main class="error-card"><span class="error-code">404</span><p class="eyebrow">СТРАНИЦА НЕ НАЙДЕНА</p><h1>Похоже, эта нота потерялась</h1><p class="error-message">Адрес <code>${safePath}</code> не существует. Проверьте ссылку или вернитесь к каталогу.</p><a class="button button-primary" href="/">Вернуться в каталог</a></main></body></html>`;
  response.writeHead(404, {
    "Cache-Control": "no-store",
    "Content-Type": "text/html; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(body);
}

async function readJsonBody(request, maxBytes = 16_384) {
  const chunks = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > maxBytes) {
      const error = new Error("Слишком большой запрос.");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const error = new Error("Некорректный JSON.");
    error.statusCode = 400;
    throw error;
  }
}

function isValidProfile(profile) {
  return profile
    && typeof profile.name === "string"
    && profile.name.trim().length > 0
    && typeof profile.email === "string"
    && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email.trim())
    && typeof profile.phone === "string"
    && profile.phone.trim().length > 0
    && typeof profile.city === "string"
    && profile.city.trim().length > 0
    && typeof profile.address === "string";
}

async function handleApi(request, response, pathname) {
  if (pathname === "/api/bootstrap" && request.method === "GET") {
    database = await loadDatabase();
    sendJson(response, 200, {
      products: database.products,
      profile: database.profile,
      orders: database.orders,
    });
    return true;
  }

  if (pathname.startsWith("/api/products/") && request.method === "GET") {
    const id = decodeURIComponent(pathname.slice("/api/products/".length));
    const product = database.products.find((item) => item.id === id);
    if (!product) sendJson(response, 404, { error: "Товар не найден." });
    else sendJson(response, 200, product);
    return true;
  }

  if (pathname === "/api/profile" && request.method === "PUT") {
    const profile = await readJsonBody(request);
    if (!isValidProfile(profile)) {
      sendJson(response, 400, { error: "Проверьте имя, электронную почту, телефон и город." });
      return true;
    }
    database = await loadDatabase();
    database.profile = {
      name: profile.name.trim(),
      email: profile.email.trim(),
      phone: profile.phone.trim(),
      city: profile.city.trim(),
      address: profile.address.trim(),
    };
    await fs.writeFile(DATABASE_PATH, `${JSON.stringify(database, null, 2)}\n`, "utf8");
    sendJson(response, 200, database.profile);
    return true;
  }

  if (pathname.startsWith("/api/")) {
    const knownApi = pathname === "/api/bootstrap"
      || pathname === "/api/profile"
      || pathname.startsWith("/api/products/");
    sendJson(response, knownApi ? 405 : 404, {
      error: knownApi ? "Метод не поддерживается." : "API-маршрут не найден.",
    });
    return true;
  }

  return false;
}

async function handleRequest(request, response) {
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  const pathname = decodeURIComponent(url.pathname);

  try {
    if (await handleApi(request, response, pathname)) return;

    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { Allow: "GET, HEAD", "Content-Type": "text/plain; charset=utf-8" });
      response.end("Метод не поддерживается.");
      return;
    }

    const productMatch = pathname.match(/^\/product\/([^/]+)$/);
    const knownPage = new Set(["/", "/catalog", "/favorites", "/cart", "/profile", "/contacts"]);
    const knownProduct = productMatch && database.products.some((product) => product.id === productMatch[1]);
    if (knownPage.has(pathname) || knownProduct) {
      await sendFile(response, path.join(ROOT, "index.html"));
      return;
    }

    const filePath = path.resolve(ROOT, `.${pathname}`);
    if (filePath.startsWith(`${ROOT}${path.sep}`)) {
      try {
        const stat = await fs.stat(filePath);
        if (stat.isFile()) {
          await sendFile(response, filePath);
          return;
        }
      } catch (error) {
        if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
      }
    }

    sendNotFound(response, pathname);
  } catch (error) {
    if (response.headersSent) {
      response.destroy(error);
      return;
    }
    if (error.statusCode) {
      sendJson(response, error.statusCode, { error: error.message });
      return;
    }
    console.error("Request failed:", error);
    sendJson(response, 500, { error: "Внутренняя ошибка сервера." });
  }
}

async function start() {
  database = await loadDatabase();
  const server = http.createServer((request, response) => {
    void handleRequest(request, response);
  });
  server.listen(PORT, "127.0.0.1", () => {
    console.log(`МУЗМАГ доступен: http://127.0.0.1:${PORT}`);
  });
}

start().catch((error) => {
  console.error("Не удалось запустить сервер:", error);
  process.exitCode = 1;
});
