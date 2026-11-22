(function () {
  "use strict";

  const body = document.body;
  const preloader = document.querySelector("#preloader");
  const enterButton = document.querySelector("#enter-button");
  const soundButton = document.querySelector("#sound-toggle");
  const soundLabel = document.querySelector("#sound-label");
  const header = document.querySelector(".site-header");
  const backToTop = document.querySelector("#back-to-top");

  function updateSoundButton(isPlaying) {
    soundButton.setAttribute("aria-pressed", String(isPlaying));
    soundLabel.textContent = isPlaying ? "Silenciar" : "Sonido";
  }

  async function enterExperience() {
    enterButton.disabled = true;

    try {
      const audioStarted = await window.BatsAudio.start();
      updateSoundButton(audioStarted);
    } catch (error) {
      // El contenido sigue disponible aunque el dispositivo no permita audio.
      console.warn("No fue posible iniciar el audio:", error);
      updateSoundButton(false);
    }

    body.classList.remove("is-loading");
    preloader.classList.add("is-hidden");
    preloader.setAttribute("aria-hidden", "true");
    window.BatsScroll.start();

    window.setTimeout(() => {
      document.querySelector(".brand").focus({ preventScroll: true });
    }, 720);
  }

  async function toggleSound() {
    try {
      const isPlaying = await window.BatsAudio.toggleMute();
      updateSoundButton(isPlaying);
    } catch (error) {
      console.warn("No fue posible cambiar el estado del audio:", error);
    }
  }

  function updateHeader() {
    header.classList.toggle("is-scrolled", window.scrollY > 24);
  }

  window.BatsScroll.init();
  enterButton.addEventListener("click", enterExperience);
  soundButton.addEventListener("click", toggleSound);
  backToTop.addEventListener("click", window.BatsScroll.toTop);
  window.addEventListener("scroll", updateHeader, { passive: true });
  window.addEventListener("load", window.BatsScroll.refresh);
  updateHeader();
})();
