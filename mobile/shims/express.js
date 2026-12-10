/**
 * A small stand-in for the parts of Express that Balamitra's server code uses, so the same route code can run
 * inside the Android app's WebView with no network server. Supports: app/router .use/.get/.post/.put/.patch/.delete,
 * ":param" paths, mounted routers and middleware (req.path is relative to the mount point, as in Express),
 * async handlers, error middleware with four arguments, and res.status/json/send/set/get/type.
 */
function compile(pattern) {
  const keys = [];
  const body = pattern.replace(/\/+$/, "").replace(/[.+*?^${}()|[\]\\]/g, "\\$&").replace(/:(\w+)/g, (_, k) => { keys.push(k); return "([^/]+)"; });
  return { re: new RegExp("^" + body + "/?$"), keys };
}

function call(fn, args, onError) {
  try {
    const r = fn(...args);
    if (r && typeof r.catch === "function") r.catch(onError);
  } catch (e) { onError(e); }
}

function handle(stack, req, res, done) {
  const base = req.path;
  let i = 0;
  function next(err) {
    if (res.finished) return;
    while (i < stack.length) {
      const L = stack[i++];
      if (L.use) {
        const p = L.prefix;
        if (p && !(base === p || base.startsWith(p + "/"))) continue;
        const isErrHandler = L.fn.length === 4;
        if (err ? !isErrHandler : isErrHandler) continue;
        req.path = p ? base.slice(p.length) || "/" : base;
        const back = (e) => { req.path = base; next(e); };
        call(L.fn, err ? [err, req, res, back] : [req, res, back], back);
        return;
      }
      if (err || L.method !== req.method) continue;
      const m = L.re.exec(base);
      if (!m) continue;
      req.params = {};
      L.keys.forEach((k, j) => (req.params[k] = decodeURIComponent(m[j + 1])));
      run(L.fns, 0);
      return;
    }
    done(err);
  }
  function run(fns, j) {
    call(fns[j], [req, res, (e) => (e ? next(e) : j + 1 < fns.length ? run(fns, j + 1) : next())], next);
  }
  next();
}

function Router() {
  const stack = [];
  const router = (req, res, next) => handle(stack, req, res, next);
  router.stack = stack;
  router.use = (...args) => {
    const prefix = typeof args[0] === "string" ? args.shift().replace(/\/+$/, "") : "";
    args.forEach((fn) => stack.push({ use: true, prefix, fn }));
    return router;
  };
  ["get", "post", "put", "patch", "delete"].forEach((m) => {
    router[m] = (path, ...fns) => { stack.push({ method: m.toUpperCase(), ...compile(path), fns }); return router; };
  });
  return router;
}

function createApp() {
  const app = Router();
  const settings = {};
  app.disable = (k) => { settings[k] = false; return app; };
  app.enable = (k) => { settings[k] = true; return app; };
  app.set = (k, v) => { settings[k] = v; return app; };
  app.listen = () => ({ close() {} });
  /** Runs one request through the app. Resolves with { status, headers, body }. */
  app.dispatch = (req) => new Promise((resolve) => {
    const res = {
      statusCode: 200, headers: {}, finished: false,
      status(c) { this.statusCode = c; return this; },
      set(k, v) {
        if (typeof k === "object") Object.keys(k).forEach((x) => (this.headers[x.toLowerCase()] = String(k[x])));
        else this.headers[k.toLowerCase()] = String(v);
        return this;
      },
      get(k) { return this.headers[k.toLowerCase()]; },
      type(t) { this.headers["content-type"] = t.includes("/") ? t : "text/" + t; return this; },
      json(o) { this.headers["content-type"] = "application/json; charset=utf-8"; return this.send(JSON.stringify(o)); },
      send(b) {
        if (this.finished) return this;
        this.finished = true;
        if (b != null && typeof b !== "string") { this.headers["content-type"] = this.headers["content-type"] || "application/json; charset=utf-8"; b = JSON.stringify(b); }
        resolve({ status: this.statusCode, headers: this.headers, body: b == null ? "" : b });
        return this;
      },
      end(b) { return this.send(b || ""); }
    };
    req.get = (k) => req.headers[String(k).toLowerCase()];
    handle(app.stack, req, res, (err) => {
      if (res.finished) return;
      if (err) { console.error(err); res.status(500).json({ error: "Something went wrong in the app." }); }
      else res.status(404).json({ error: "Not found." });
    });
  });
  return app;
}

createApp.Router = Router;
createApp.json = () => (req, res, next) => next(); // the body is parsed before dispatch
createApp.static = () => (req, res, next) => next(); // pages are served by the Android app itself
module.exports = createApp;
