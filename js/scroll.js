(function () {
  "use strict";

  let lenis = null;
  let horizontalSection = null;
  let horizontalTrack = null;
  let maxHorizontalTravel = 0;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function measureHorizontalSection() {
    if (!horizontalSection || !horizontalTrack) return;

    if (reduceMotion.matches) {
      horizontalSection.style.height = "auto";
      horizontalTrack.style.transform = "none";
      maxHorizontalTravel = 0;
      return;
    }

    maxHorizontalTravel = Math.max(0, horizontalTrack.scrollWidth - window.innerWidth);
    horizontalSection.style.height = `${window.innerHeight + maxHorizontalTravel}px`;
  }

  function updateHorizontalSection() {
    if (!horizontalSection || !horizontalTrack || reduceMotion.matches) return;

    const rect = horizontalSection.getBoundingClientRect();
    const scrollableDistance = Math.max(1, horizontalSection.offsetHeight - window.innerHeight);
    const progress = Math.min(1, Math.max(0, -rect.top / scrollableDistance));
    horizontalTrack.style.transform = `translate3d(${-progress * maxHorizontalTravel}px, 0, 0)`;
  }

  function initScroll() {
    horizontalSection = document.querySelector(".species-section");
    horizontalTrack = document.querySelector("#species-track");

    if (typeof window.Lenis === "function") {
      lenis = new window.Lenis({
        autoRaf: true,
        anchors: { offset: -70 },
        smoothWheel: true,
        lerp: 0.085,
        respectReducedMotion: true
      });

      // El preloader mantiene el sitio quieto hasta que se pulse “Entrar”.
      lenis.stop();
      lenis.on("scroll", updateHorizontalSection);
    } else {
      // Respaldo: el sitio sigue funcionando si el CDN de Lenis no responde.
      window.addEventListener("scroll", updateHorizontalSection, { passive: true });
    }

    measureHorizontalSection();
    updateHorizontalSection();

    window.addEventListener("resize", () => {
      measureHorizontalSection();
      updateHorizontalSection();
      if (lenis) lenis.resize();
    });

    reduceMotion.addEventListener("change", () => {
      measureHorizontalSection();
      updateHorizontalSection();
    });
  }

  function startScroll() {
    if (lenis) lenis.start();
  }

  function scrollToTop() {
    if (lenis) {
      lenis.scrollTo(0, { duration: reduceMotion.matches ? 0 : 1.3 });
    } else {
      window.scrollTo({ top: 0, behavior: reduceMotion.matches ? "auto" : "smooth" });
    }
  }

  window.BatsScroll = {
    init: initScroll,
    start: startScroll,
    toTop: scrollToTop,
    refresh: measureHorizontalSection
  };
})();
