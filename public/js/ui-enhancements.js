(function () {
  function scheduleHeroVideo() {
    var video = document.querySelector(".hero__video");
    if (!video || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (navigator.connection && navigator.connection.saveData) return;
    var source = video.querySelector("source[data-src]");
    if (!source) return;

    function loadHeroVideo() {
      if (video.dataset.loaded === "true") return;
      source.src = source.dataset.src;
      video.dataset.loaded = "true";
      video.load();
      video.play()?.catch(function () {});
    }

    function loadWhenIdle() {
      if ("requestIdleCallback" in window) {
        window.requestIdleCallback(loadHeroVideo, { timeout: 2500 });
      } else {
        window.setTimeout(loadHeroVideo, 1800);
      }
    }

    if ("IntersectionObserver" in window) {
      var observer = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return;
        observer.disconnect();
        loadWhenIdle();
      });
      observer.observe(video);
    } else {
      loadWhenIdle();
    }
  }

  if (document.readyState === "complete") {
    scheduleHeroVideo();
  } else {
    window.addEventListener("load", scheduleHeroVideo, { once: true });
  }

  (function () {
    var image = document.getElementById("colecImg");
    var viewer = document.getElementById("colecImgWrap");
    if (!image || !viewer) return;

    function syncSkeleton() {
      viewer.classList.toggle("is-loading", Boolean(image.getAttribute("src")) && !image.complete);
    }

    image.addEventListener("load", syncSkeleton);
    image.addEventListener("error", syncSkeleton);
    new MutationObserver(syncSkeleton).observe(image, {
      attributes: true,
      attributeFilter: ["src"],
    });
    syncSkeleton();
  })();

  // Galería: entrada escalonada
  (function () {
    var galeria = document.getElementById("marcaGaleria");
    if (!galeria) return;
    new IntersectionObserver(
      function (entries) {
        if (entries[0].isIntersecting) galeria.classList.add("is-visible");
      },
      { threshold: 0.1 },
    ).observe(galeria);

    // Carrusel mobile infinito con transform + transitionend
    if (window.matchMedia("(max-width:768px)").matches) {
      var strip = document.getElementById("marcaGaleriaStrip");
      var track = document.getElementById("marcaGaleriaTrack");
      var dots = document.querySelectorAll(".marca__galeria-dot");
      if (!strip || !track) return;
      var origItems = Array.from(track.querySelectorAll(".marca__galeria-item"));
      var total = origItems.length;
      if (!total) return;
      var current = total; // empieza en primer original
      var autoTimer;

      // Clonar: prepend clones al inicio, append al final
      origItems
        .slice()
        .reverse()
        .forEach(function (item) {
          var c = item.cloneNode(true);
          c.setAttribute("aria-hidden", "true");
          track.insertBefore(c, track.firstChild);
        });
      origItems.forEach(function (item) {
        var c = item.cloneNode(true);
        c.setAttribute("aria-hidden", "true");
        track.appendChild(c);
      });

      var allItems = Array.from(track.querySelectorAll(".marca__galeria-item"));

      function getX(idx) {
        var item = allItems[idx];
        if (!item) return 0;
        return strip.offsetWidth / 2 - item.offsetLeft - item.offsetWidth / 2;
      }

      function goTo(idx, animate) {
        if (idx >= total * 2) idx -= total;
        else if (idx < total) idx += total;
        current = idx;
        track.style.transition =
          animate === false ? "none" : "transform .52s cubic-bezier(0.16,1,0.3,1)";
        track.style.transform = "translateX(" + getX(idx) + "px)";
        var dotIdx = (((idx - total) % total) + total) % total;
        dots.forEach(function (d, i) {
          d.classList.toggle("is-active", i === dotIdx);
        });
      }

      // Salto silencioso después de la transición (loop infinito)
      track.addEventListener("transitionend", function () {
        if (current >= total * 2) goTo(current - total, false);
        else if (current < total) goTo(current + total, false);
      });

      function startAuto() {
        clearInterval(autoTimer);
        autoTimer = setInterval(function () {
          goTo(current + 1);
        }, 3200);
      }

      // Touch swipe
      var txStart = 0;
      strip.addEventListener(
        "touchstart",
        function (e) {
          txStart = e.touches[0].clientX;
          clearInterval(autoTimer);
        },
        { passive: true },
      );
      strip.addEventListener(
        "touchend",
        function (e) {
          var dx = txStart - e.changedTouches[0].clientX;
          if (Math.abs(dx) > 40) goTo(dx > 0 ? current + 1 : current - 1);
          startAuto();
        },
        { passive: true },
      );

      // Flechas
      var btnPrev = document.getElementById("galeriaPrev");
      var btnNext = document.getElementById("galeriaNext");
      if (btnPrev)
        btnPrev.addEventListener("click", function () {
          goTo(current - 1);
          startAuto();
        });
      if (btnNext)
        btnNext.addEventListener("click", function () {
          goTo(current + 1);
          startAuto();
        });

      // Dots
      dots.forEach(function (dot) {
        dot.addEventListener("click", function () {
          goTo(total + parseInt(dot.dataset.index));
          startAuto();
        });
      });

      goTo(total, false);
      startAuto();
    }
  })();

  // Autoplay YouTube cuando llega a la sección
  (function () {
    var iframe = document.getElementById("marcaVideoIframe");
    if (!iframe) return;
    var loaded = false;
    new IntersectionObserver(
      function (entries) {
        if (entries[0].isIntersecting && !loaded) {
          loaded = true;
          iframe.src = iframe.dataset.src;
        }
      },
      { threshold: 0.4 },
    ).observe(iframe);
  })();

  // 3. Interceptar openCarta para transición en modal
  window.addEventListener("load", function () {
    var orig = window.openCarta;
    if (!orig) return;
    window.openCarta = function (src, nombre) {
      var img = document.getElementById("cartaModalImg");
      if (img) {
        img.classList.add("is-fading");
        img.onload = function () {
          img.classList.remove("is-fading");
        };
        img.onerror = function () {
          img.classList.remove("is-fading");
        };
      }
      orig(src, nombre);
    };
  });
})();
