/* Drawings: the photo viewer, gallery rotate buttons and patent-link previews for the library site.
 *
 * - Any `.tp-drawings` gallery (patent pages: the drawing sheets; machine pages: the first sheet of each patent)
 *   opens a full-screen viewer: zoom (wheel, pinch, double-click, + / -), pan (drag), next / previous (arrows,
 *   swipe, thumbnails), rotate, the original image and the patent page. Esc closes.
 * - Rotation is remembered in this browser: "rotate all" turns every drawing on every page (old sheets are often
 *   drawn sideways), and the viewer can also turn one sheet on its own. Both add up.
 * - Hovering a link to a US patent shows its first drawing sheet (from assets/drawings.json, fetched on first hover).
 *
 * Generated pages carry plain HTML (tools/build_kb.py); this file only adds behaviour. Source: tools/public_site/.
 */
(function () {
  "use strict";
  var KEY_ALL = "tp-rotate-all", KEY_ONE = "tp-rotate-sheet";
  var GCS = "https://patentimages.storage.googleapis.com/";

  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  function norm(d) { return ((d % 360) + 360) % 360; }
  var rotAll = norm(load(KEY_ALL, 0)), rotOne = load(KEY_ONE, {});
  function rotOf(url) { return norm(rotAll + (rotOne[url] || 0)); }

  function base() {
    var c = document.getElementById("__config");
    try { return new URL(JSON.parse(c.textContent).base + "/", location.href).href; } catch (e) { return null; }
  }
  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) {
      if (k === "text") e.textContent = attrs[k];
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  var ICON = {  // Material Design icons, inline so they work offline
    left: "M15.41 16.59 10.83 12l4.58-4.59L14 6l-6 6 6 6z",
    right: "M8.59 16.59 13.17 12 8.59 7.41 10 6l6 6-6 6z",
    ccw: "M7.11 8.53 5.7 7.11C4.8 8.27 4.24 9.61 4.07 11h2.02c.14-.87.49-1.72 1.02-2.47M6.09 13H4.07c.17 1.39.72 2.73 1.62 3.89l1.41-1.42c-.52-.75-.87-1.59-1.01-2.47m1.01 5.32c1.16.9 2.51 1.44 3.9 1.61V17.9c-.87-.15-1.71-.49-2.46-1.03zM13 4.07V1L8.45 5.55 13 10V6.09c2.84.48 5 2.94 5 5.91s-2.16 5.43-5 5.91v2.02c3.95-.49 7-3.85 7-7.93s-3.05-7.44-7-7.93",
    cw: "M15.55 5.55 11 1v3.07C7.06 4.56 4 7.92 4 12s3.05 7.44 7 7.93v-2.02c-2.84-.48-5-2.94-5-5.91s2.16-5.43 5-5.91V10zM19.93 11c-.17-1.39-.72-2.73-1.62-3.89l-1.42 1.42c.54.75.88 1.6 1.02 2.47zM13 17.9v2.02c1.39-.17 2.74-.71 3.9-1.61l-1.44-1.44c-.75.54-1.59.89-2.46 1.03m3.89-2.42 1.42 1.41c.9-1.16 1.45-2.5 1.62-3.89h-2.02c-.14.87-.48 1.72-1.02 2.48",
    plus: "M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z",
    minus: "M19 13H5v-2h14z",
    fit: "M5 15H3v4c0 1.1.9 2 2 2h4v-2H5zM5 5h4V3H5c-1.1 0-2 .9-2 2v4h2zm14-2h-4v2h4v4h2V5c0-1.1-.9-2-2-2m0 16h-4v2h4c1.1 0 2-.9 2-2v-4h-2z",
    open: "M19 19H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2v-7h-2zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3z",
    doc: "M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8zm2 16H8v-2h8zm0-4H8v-2h8zm-3-5V3.5L18.5 9z",
    close: "M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"
  };
  function icon(name) {
    var s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true");
    var p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", ICON[name]); s.appendChild(p);
    return s;
  }
  function btn(name, title, fn, label) {
    var b = h("button", { type: "button", title: title, "aria-label": title, onclick: function (e) { e.stopPropagation(); fn(); } },
      [icon(name)]);
    if (label) b.appendChild(h("span", { text: label }));
    return b;
  }

  /* ---- galleries: rotation of the thumbnails, the rotate-all toolbar ---- */
  function applyRotation() {
    document.querySelectorAll(".tp-sheet img").forEach(function (img) {
      var r = rotOf(img.getAttribute("data-full") || img.src);
      img.style.setProperty("--tp-r", r + "deg");
      img.classList.toggle("tp-quarter", r % 180 !== 0);
    });
    document.querySelectorAll(".tp-rot-state").forEach(function (s) {
      s.textContent = rotAll ? "all drawings turned " + rotAll + "°" : "";
    });
    if (V.open) V.render();
  }
  function setAll(d) { rotAll = norm(d); save(KEY_ALL, rotAll); applyRotation(); }
  function resetAll() { rotAll = 0; rotOne = {}; save(KEY_ALL, 0); save(KEY_ONE, {}); applyRotation(); }

  function initGalleries(root) {
    (root || document).querySelectorAll(".tp-drawings:not([data-tp])").forEach(function (g) {
      g.setAttribute("data-tp", "1");
      var bar = h("div", { class: "tp-rotbar" }, [
        btn("ccw", "Turn every drawing a quarter left (remembered on every page)", function () { setAll(rotAll - 90); }, "Rotate all"),
        btn("cw", "Turn every drawing a quarter right (remembered on every page)", function () { setAll(rotAll + 90); }),
        h("button", { type: "button", class: "tp-reset", title: "Back to upright, every drawing", onclick: resetAll, text: "Reset" }),
        h("span", { class: "tp-rot-state" })
      ]);
      g.parentNode.insertBefore(bar, g);
    });
    applyRotation();
  }

  /* ---- the viewer ---- */
  var V = { open: false, items: [], i: 0, s: 1, x: 0, y: 0, fit: 1 };

  function items(gallery) {
    return Array.prototype.map.call(gallery.querySelectorAll(".tp-sheet"), function (a) {
      var img = a.querySelector("img");
      return { src: img.getAttribute("data-full") || a.href, caption: a.getAttribute("data-caption") || img.alt || "",
               patent: a.getAttribute("data-patent") || gallery.getAttribute("data-patent") || "" };
    });
  }

  function build() {
    if (V.el) return;
    V.img = h("img", { class: "tp-v-img", alt: "", draggable: "false" });
    V.img.addEventListener("load", function () { V.reset(); });
    V.stage = h("div", { class: "tp-v-stage" }, [V.img]);
    V.cap = h("span", { class: "tp-v-cap" });
    V.count = h("span", { class: "tp-v-count" });
    V.orig = h("a", { class: "tp-v-btn", target: "_blank", rel: "noopener", title: "Open the original image" }, [icon("open")]);
    V.page = h("a", { class: "tp-v-btn", title: "The patent's page" }, [icon("doc")]);
    V.thumbs = h("div", { class: "tp-v-thumbs" });
    V.prev = btn("left", "Previous (←)", function () { go(-1); }); V.prev.className = "tp-v-nav tp-v-prev";
    V.next = btn("right", "Next (→)", function () { go(1); }); V.next.className = "tp-v-nav tp-v-next";
    var sep = function () { return h("span", { class: "tp-v-sep" }); };
    V.bar = h("div", { class: "tp-v-bar" }, [
      V.count, V.cap, h("span", { class: "tp-v-grow" }),
      btn("ccw", "Turn this sheet left (r with Shift)", function () { turnOne(-90); }),
      btn("cw", "Turn this sheet right (r)", function () { turnOne(90); }),
      sep(),
      btn("ccw", "Turn every drawing left, on every page", function () { setAll(rotAll - 90); }, "all"),
      btn("cw", "Turn every drawing right, on every page", function () { setAll(rotAll + 90); }, "all"),
      sep(),
      btn("minus", "Zoom out (-)", function () { zoom(1 / 1.4); }),
      btn("fit", "Fit (0)", function () { V.reset(); }),
      btn("plus", "Zoom in (+)", function () { zoom(1.4); }),
      sep(), V.orig, V.page,
      btn("close", "Close (Esc)", close)
    ]);
    V.el = h("div", { class: "tp-viewer", role: "dialog", "aria-modal": "true", "aria-label": "Drawing viewer", tabindex: "-1" },
      [V.bar, V.stage, V.prev, V.next, V.thumbs]);
    V.stage.addEventListener("click", function (e) { if (e.target === V.stage && !V.moved) close(); });
    V.stage.addEventListener("wheel", function (e) {
      e.preventDefault();
      zoom(Math.pow(1.0015, -e.deltaY), e.clientX, e.clientY);
    }, { passive: false });
    V.stage.addEventListener("dblclick", function (e) {
      if (V.s > V.fit * 1.05) V.reset(); else zoom(2.5, e.clientX, e.clientY);
    });
    pointers();
    document.body.appendChild(V.el);
  }

  V.render = function () {
    var r = rotOf(V.items[V.i].src);
    V.img.style.transform = "translate(-50%, -50%) translate(" + V.x + "px, " + V.y + "px) rotate(" + r + "deg) scale(" + V.s + ")";
  };
  V.reset = function () {  // fit the (turned) sheet to the stage
    var w = V.img.naturalWidth || 1, hh = V.img.naturalHeight || 1, q = rotOf(V.items[V.i].src) % 180 !== 0;
    var sw = V.stage.clientWidth - 24, sh = V.stage.clientHeight - 24;
    V.fit = Math.min(sw / (q ? hh : w), sh / (q ? w : hh));
    V.s = V.fit; V.x = 0; V.y = 0; V.render();
  };
  function zoom(f, cx, cy) {
    var s = Math.max(V.fit * 0.5, Math.min(V.fit * 12, V.s * f));
    f = s / V.s;
    var b = V.stage.getBoundingClientRect();
    var ox = (cx == null ? b.width / 2 : cx - b.left) - b.width / 2, oy = (cy == null ? b.height / 2 : cy - b.top) - b.height / 2;
    V.x = ox - (ox - V.x) * f; V.y = oy - (oy - V.y) * f; V.s = s;
    V.render();
  }
  function turnOne(d) {
    var u = V.items[V.i].src;
    rotOne[u] = norm((rotOne[u] || 0) + d);
    if (!rotOne[u]) delete rotOne[u];
    save(KEY_ONE, rotOne); applyRotation(); V.reset();
  }
  function show(i) {
    V.i = (i + V.items.length) % V.items.length;
    var it = V.items[V.i], b = base();
    V.img.src = it.src;
    if (V.img.complete) V.reset();
    V.cap.textContent = it.caption;
    V.count.textContent = V.items.length > 1 ? (V.i + 1) + " / " + V.items.length : "";
    V.orig.href = it.src;
    var onPage = it.patent && location.pathname.indexOf("/patents/" + it.patent + "/") >= 0;
    V.page.style.display = it.patent && b && !onPage ? "" : "none";
    if (it.patent && b) V.page.href = b + "patents/" + it.patent + "/";
    V.prev.style.display = V.next.style.display = V.items.length > 1 ? "" : "none";
    Array.prototype.forEach.call(V.thumbs.children, function (t, k) {
      t.classList.toggle("tp-on", k === V.i);
      if (k === V.i) t.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
  }
  function go(d) { show(V.i + d); }
  function openViewer(list, i) {
    build();
    V.items = list; V.open = true;
    V.thumbs.innerHTML = "";
    if (list.length > 1) list.forEach(function (it, k) {
      V.thumbs.appendChild(h("button", { type: "button", title: it.caption, onclick: function () { show(k); } },
        [h("img", { src: it.src, alt: "", loading: "lazy" })]));
    });
    V.thumbs.style.display = list.length > 1 ? "" : "none";
    V.el.classList.add("tp-open");
    document.documentElement.classList.add("tp-noscroll");
    V.back = document.activeElement;
    V.el.focus();
    show(i);
  }
  function close() {
    if (!V.open) return;
    V.open = false;
    V.el.classList.remove("tp-open");
    document.documentElement.classList.remove("tp-noscroll");
    V.img.removeAttribute("src");
    if (V.back && V.back.focus) V.back.focus();
  }

  function pointers() {  // drag to pan, pinch to zoom, swipe to change sheet
    var pts = {}, start = null, pinch = null;
    V.stage.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      V.stage.setPointerCapture(e.pointerId);
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(pts);
      V.moved = false;
      if (ids.length === 1) start = { x: e.clientX, y: e.clientY, vx: V.x, vy: V.y, t: Date.now() };
      if (ids.length === 2) {
        var a = pts[ids[0]], b = pts[ids[1]];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: V.s };
      }
    });
    V.stage.addEventListener("pointermove", function (e) {
      if (!pts[e.pointerId]) return;
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(pts);
      if (ids.length === 2 && pinch) {
        var a = pts[ids[0]], b = pts[ids[1]];
        zoom(pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d / V.s, (a.x + b.x) / 2, (a.y + b.y) / 2);
        V.moved = true;
      } else if (ids.length === 1 && start) {
        var dx = e.clientX - start.x, dy = e.clientY - start.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) V.moved = true;
        if (V.s > V.fit * 1.02) { V.x = start.vx + dx; V.y = start.vy + dy; V.render(); }
        V.stage.classList.toggle("tp-grab", V.moved);
      }
    });
    function up(e) {
      if (!pts[e.pointerId]) return;
      var one = Object.keys(pts).length === 1;
      delete pts[e.pointerId];
      V.stage.classList.remove("tp-grab");
      if (one && start && !pinch && V.s <= V.fit * 1.02) {  // a swipe at fit size
        var dx = e.clientX - start.x, dy = e.clientY - start.y;
        if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy) && Date.now() - start.t < 800) go(dx < 0 ? 1 : -1);
      }
      if (Object.keys(pts).length < 2) pinch = null;
      if (!Object.keys(pts).length) { start = null; setTimeout(function () { V.moved = false; }, 0); }
    }
    V.stage.addEventListener("pointerup", up);
    V.stage.addEventListener("pointercancel", up);
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest(".tp-drawings .tp-sheet");
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault();
    var g = a.closest(".tp-drawings");
    openViewer(items(g), Array.prototype.indexOf.call(g.querySelectorAll(".tp-sheet"), a));
  });
  document.addEventListener("keydown", function (e) {
    if (!V.open) return;
    var k = e.key, done = true;
    if (k === "Escape") close();
    else if (k === "ArrowRight" || k === "PageDown") go(1);
    else if (k === "ArrowLeft" || k === "PageUp") go(-1);
    else if (k === "+" || k === "=") zoom(1.4);
    else if (k === "-" || k === "_") zoom(1 / 1.4);
    else if (k === "0") V.reset();
    else if (k === "r") turnOne(90);
    else if (k === "R") turnOne(-90);
    else done = false;
    if (done) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  window.addEventListener("resize", function () { if (V.open) V.reset(); });

  /* ---- hover previews of patent links ---- */
  var map = null, loading = null, tip = null, tipFor = null, timer = null;
  function drawings() {
    if (map || loading) return loading || Promise.resolve(map);
    var b = base();
    if (!b || !window.fetch) return Promise.resolve(null);
    loading = fetch(b + "assets/drawings.json").then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (j) { map = j; return j; }).catch(function () { map = {}; return map; });
    return loading;
  }
  function firstSheet(pid, v) {  // "59f23889ddb22dde81c2" is short for the usual Google path
    var p = v[0];
    if (/^[0-9a-f]{20}$/.test(p)) p = p.slice(0, 2) + "/" + p.slice(2, 4) + "/" + p.slice(4, 6) + "/" + p.slice(6) + "/" + pid + "-drawings-page-1.png";
    return GCS + p;
  }
  function patentOf(a) {
    if (!a.href || a.closest(".tp-drawings, .tp-viewer, .tp-tip, .md-nav, .md-search")) return null;
    var m = /\/patents\/(US[A-Z]*\d+)\/?(?:index\.html)?(?:#.*)?$/.exec(a.href);
    return m && m[1];
  }
  function hideTip() { clearTimeout(timer); if (tip) tip.classList.remove("tp-show"); tipFor = null; }
  document.addEventListener("pointerover", function (e) {
    if (e.pointerType && e.pointerType !== "mouse") return;
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || a === tipFor) return;
    var pid = patentOf(a);
    if (!pid) return;
    hideTip(); tipFor = a;
    timer = setTimeout(function () {
      drawings().then(function (m) {
        var v = m && m[pid];
        if (!v || tipFor !== a) return;
        if (!tip) {
          tip = h("div", { class: "tp-tip", "aria-hidden": "true" }, [h("img", { alt: "" }), h("div", { class: "tp-tip-cap" })]);
          document.body.appendChild(tip);
        }
        var img = tip.firstChild, url = firstSheet(pid, v), r = rotOf(url);
        img.src = url;
        img.style.setProperty("--tp-r", r + "deg");
        tip.classList.toggle("tp-quarter", r % 180 !== 0);
        tip.lastChild.textContent = pid + (v[1] > 1 ? " · sheet 1 of " + v[1] : " · drawing");
        var rc = a.getBoundingClientRect(), W = 300, H = 400;
        var left = Math.min(Math.max(8, rc.left), window.innerWidth - W - 8);
        var top = rc.bottom + 8 + H > window.innerHeight ? rc.top - H - 8 : rc.bottom + 8;
        tip.style.left = left + "px"; tip.style.top = Math.max(8, top) + "px";
        tip.classList.add("tp-show");
      });
    }, 250);
  });
  document.addEventListener("pointerout", function (e) {
    if (tipFor && !(e.relatedTarget && tipFor.contains(e.relatedTarget)) && e.target.closest && e.target.closest("a") === tipFor) hideTip();
  });
  window.addEventListener("scroll", hideTip, { passive: true });

  if (window.document$ && window.document$.subscribe) window.document$.subscribe(function () { hideTip(); close(); initGalleries(); });
  else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { initGalleries(); });
  else initGalleries();
  window.addEventListener("storage", function (e) {  // another tab turned the drawings
    if (e.key === KEY_ALL || e.key === KEY_ONE) { rotAll = norm(load(KEY_ALL, 0)); rotOne = load(KEY_ONE, {}); applyRotation(); }
  });
})();
