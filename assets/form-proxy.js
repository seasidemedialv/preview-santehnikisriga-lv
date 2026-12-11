/* form-proxy.js (13.11.2026, FORM-FIX-GUIDE): the original form (owner: never change it) still calls
   fetch(<Activepieces webhook>). This sends that call to the site's own /api/forma/pieteikums first
   (Cloudflare saves it and forwards with up to 5 tries), twice, then to Activepieces directly as before.
   Some Wi-Fi networks, DNS filters and in-app browsers block cloud.activepieces.com. */
(function () {
  var HOOK = "https://cloud.activepieces.com/api/v1/webhooks/YHYhWwQ5PbRa9lrXng36g", ROUTE = "/api/forma/pieteikums";
  var orig = window.fetch;
  if (!orig || !window.AbortController) return;
  function post(url, body, ms) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, ms);
    return orig.call(window, url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: c.signal })
      .finally(function () { clearTimeout(t); });
  }
  function newId() {
    try { if (crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || "";
    if (url !== HOOK || !init || String(init.method || "").toUpperCase() !== "POST") return orig.apply(this, arguments);
    var data;
    try { data = JSON.parse(init.body); } catch (e) { return orig.apply(this, arguments); }
    var id = newId();
    return (async function () {
      for (var i = 1; i <= 2; i++) {
        try {
          var r = await post(ROUTE, Object.assign({}, data, { client_id: id, attempt: "proxy-" + i }), 35000);
          if (r.ok) return r;
        } catch (e) {}
        if (i === 1) await wait(1500);
      }
      var d = await orig.call(window, HOOK, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.assign({}, data, { via: "direct-fallback", record_id: id })) });
      if (d.ok) post(ROUTE, { action: "direct_ok", id: id }, 8000).catch(function () {});
      return d;
    })();
  };
})();
