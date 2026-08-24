/* MOTION KIT v2 · Cazador de Webs — split-text, reveals, unveils,
   parallax, tilt 3D, contadores, marquee y barra de progreso.
   Vanilla, sin dependencias. Se activa solo al cargar la página. */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Barra de progreso de scroll (se crea sola)
  if (!reduced) {
    var bar = document.createElement("div");
    bar.className = "mk-progress";
    document.body.appendChild(bar);
    var onScroll = function () {
      var h = document.documentElement;
      var p = h.scrollTop / (h.scrollHeight - h.clientHeight || 1);
      bar.style.transform = "scaleX(" + p + ")";
    };
    addEventListener("scroll", onScroll, { passive: true }); onScroll();
  }

  // Si no hay intro, los split-text no esperan al telón
  if (!document.querySelector(".mk-intro")) {
    document.documentElement.style.setProperty("--mk-split-base", "0.1s");
  }

  // Split-text: trocea .mk-split en palabras animables
  document.querySelectorAll(".mk-split").forEach(function (el) {
    var words = el.textContent.trim().split(/\s+/);
    el.textContent = "";
    words.forEach(function (w, i) {
      var wrap = document.createElement("span");
      wrap.className = "mk-w";
      var inner = document.createElement("span");
      inner.textContent = w;
      inner.style.setProperty("--mk-i", i);
      wrap.appendChild(inner);
      el.appendChild(wrap);
      el.appendChild(document.createTextNode(" "));
    });
  });

  // Titular por líneas: envuelve cada <span> hijo en su máscara
  // <h2 class="mk-lines"><span>línea 1</span><span>línea 2</span></h2>
  document.querySelectorAll(".mk-lines").forEach(function (el) {
    var lines = [].slice.call(el.children);
    lines.forEach(function (line, i) {
      var mask = document.createElement("div");
      mask.className = "mk-line";
      line.style.setProperty("--mk-i", i);
      el.insertBefore(mask, line);
      mask.appendChild(line);
    });
  });

  // Reveals, unveils y titulares por líneas al scroll
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add("mk-in"); io.unobserve(e.target); }
    });
  }, { threshold: 0.18 });
  document.querySelectorAll(".mk-reveal, .mk-unveil, .mk-lines, .mk-scatter").forEach(function (el) { io.observe(el); });

  // Contadores: <span class="mk-counter" data-value="1973" data-suffix=""></span>
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var ioCount = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      ioCount.unobserve(e.target);
      var el = e.target;
      var target = parseFloat(el.dataset.value || "0");
      var suffix = el.dataset.suffix || "";
      var decimals = (el.dataset.value || "").includes(".") ? 1 : 0;
      var t0 = null;
      var step = function (ts) {
        if (!t0) t0 = ts;
        var p = Math.min((ts - t0) / 1400, 1);
        el.textContent = (target * easeOut(p)).toFixed(decimals) + suffix;
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }, { threshold: 0.6 });
  document.querySelectorAll(".mk-counter").forEach(function (el) { ioCount.observe(el); });

  // Tilt 3D en cards. Solo con mouse real (en pantalla táctil el hover se
  // queda pegado tras el primer toque) y acumulando en un cuadro: escribir
  // el transform en cada mousemove pelea con la transición y se siente gomoso.
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (!reduced && finePointer) {
    document.querySelectorAll(".mk-card").forEach(function (card) {
      var pending = null;
      card.addEventListener("mousemove", function (ev) {
        var r = card.getBoundingClientRect();
        var x = (ev.clientX - r.left) / r.width - 0.5;
        var y = (ev.clientY - r.top) / r.height - 0.5;
        if (pending) return;
        pending = requestAnimationFrame(function () {
          pending = null;
          card.style.transform = "translateY(-8px) rotateX(" + (-y * 7) + "deg) rotateY(" + (x * 7) + "deg)";
        });
      });
      card.addEventListener("mouseleave", function () {
        if (pending) { cancelAnimationFrame(pending); pending = null; }
        card.style.transform = "";
      });
    });
  }

  // Marquee: duplica el contenido para el bucle infinito
  document.querySelectorAll(".mk-marquee-track").forEach(function (track) {
    track.innerHTML += track.innerHTML;
  });

  // Motor de scrollytelling: cada [data-mk-scrolly] recibe --mk-p (progreso 0→1)
  // según su posición en el viewport. Los patrones 3D del CSS beben de esa variable.
  var scrollies = document.querySelectorAll("[data-mk-scrolly]");
  if (scrollies.length) {
    if (reduced) {
      scrollies.forEach(function (s) { s.style.setProperty("--mk-p", 1); });
    } else {
      var ticking = false;
      var updateScrollies = function () {
        ticking = false;
        scrollies.forEach(function (s) {
          var r = s.getBoundingClientRect();
          // 0 cuando la sección asoma por abajo; 1 cuando su final llega arriba.
          var total = r.height - innerHeight;
          var p = total > 0
            ? -r.top / total                             // sección alta (mk-pin/mk-film): la "película" dura todo el tramo sticky
            : (innerHeight - r.top) / (innerHeight + r.height); // sección normal: progreso al atravesar el viewport
          // En el primer arranque el navegador aún no tiene medidas y el
          // cálculo puede dar 0/0 = NaN. Sin esta red, ese NaN entra en el CSS
          // y la película no se dibuja.
          p = isFinite(p) ? Math.max(0, Math.min(1, p)) : 0;
          // Cada escritura de --mk-p obliga al navegador a recalcular el estilo
          // de TODOS los planos que la leen (una película larga tiene 15-20).
          // Por debajo de 1/2000 no se ve nada, así que no vale el recálculo.
          // isFinite cubre el primer paso (undefined) y cualquier NaN heredado:
          // comparar contra NaN siempre da falso y dejaría la variable clavada.
          if (!isFinite(s._mkP) || Math.abs(s._mkP - p) >= 0.0005 || ((p === 0 || p === 1) && s._mkP !== p)) {
            s._mkP = p;
            s.style.setProperty("--mk-p", p.toFixed(4));
            // Película: marca el shot en escena (interactividad solo del vivo)
            if (s.classList.contains("mk-film")) {
              s.querySelectorAll(".mk-shot").forEach(function (shot) {
                var inV = parseFloat(shot.style.getPropertyValue("--in")) || 0;
                var outV = parseFloat(shot.style.getPropertyValue("--out")) || 1;
                if (p >= inV && p <= outV) shot.setAttribute("data-live", "");
                else shot.removeAttribute("data-live");
              });
              // Túnel 3D: vivo cuando la cámara está cerca de su profundidad
              var n = parseFloat(s.style.getPropertyValue("--mk-nshots")) || parseFloat(s.dataset.mkShots) || 10;
              s.querySelectorAll(".mk-zshot").forEach(function (shot) {
                var zi = parseFloat(shot.style.getPropertyValue("--zi")) || 0;
                var f = p * (n - 1) - zi;
                if (f > -0.7 && f < 0.42) shot.setAttribute("data-live", "");
                else shot.removeAttribute("data-live");
              });
              // Barrido: vivo desde que la línea lo descubre hasta que lo tapan
              s.querySelectorAll(".mk-swipe").forEach(function (panel) {
                var zi = parseFloat(panel.style.getPropertyValue("--zi")) || 0;
                var f = p * (n - 1) - zi;
                if (f > -0.2 && f < 0.9) panel.setAttribute("data-live", "");
                else panel.removeAttribute("data-live");
              });
            }
          }
        });
        // El raíl se sincroniza aquí dentro, en el mismo cuadro: un listener
        // de scroll aparte encolaba un requestAnimationFrame por evento.
        if (rail && film) rail.style.setProperty("--mk-p", film._mkP || 0);
      };
      // data-mk-shots="10" → --mk-shots (duración de la película)
      scrollies.forEach(function (s) {
        if (s.dataset.mkShots) s.style.setProperty("--mk-shots", s.dataset.mkShots);
      });
      // Raíl de progreso a la derecha (solo si hay película)
      var film = document.querySelector(".mk-film");
      var rail = null;
      if (film) {
        rail = document.createElement("div");
        rail.className = "mk-rail";
        rail.innerHTML = '<div class="mk-rail-thumb"></div>';
        document.body.appendChild(rail);
        // Scrubber: pinchar/arrastrar en el raíl mueve la película
        var dragging = false;
        var scrub = function (clientY) {
          var rr = rail.getBoundingClientRect();
          var ratio = Math.max(0, Math.min(1, (clientY - rr.top) / rr.height));
          var total = film.offsetHeight - innerHeight;
          scrollTo(0, film.offsetTop + ratio * total);
        };
        rail.addEventListener("pointerdown", function (e) {
          dragging = true; rail.classList.add("mk-dragging");
          rail.setPointerCapture(e.pointerId); scrub(e.clientY); e.preventDefault();
        });
        var scrubPending = false;
        rail.addEventListener("pointermove", function (e) {
          if (!dragging || scrubPending) return;
          scrubPending = true;
          var y = e.clientY;
          requestAnimationFrame(function () { scrubPending = false; scrub(y); });
        });
        addEventListener("pointerup", function () { dragging = false; rail.classList.remove("mk-dragging"); });
      }
      addEventListener("scroll", function () {
        if (!ticking) { ticking = true; requestAnimationFrame(updateScrollies); }
      }, { passive: true });
      addEventListener("resize", updateScrollies, { passive: true });
      addEventListener("load", updateScrollies);
      updateScrollies();
    }
  }

  // El parallax de .mk-parallax lo hace el CSS con background-attachment:fixed.
  // Antes se movía background-position desde aquí en cada scroll: eso repinta
  // la sección entera fuera de la GPU y es de lo que más cuadros tira en celular.
})();
