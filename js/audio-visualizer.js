(function () {
  "use strict";

  let audioContext = null;
  let analyser = null;
  let masterGain = null;
  let oscillatorA = null;
  let oscillatorB = null;
  let frequencyData = null;
  let isStarted = false;
  let isMuted = false;

  function createAmbientAudio() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext || audioContext) return;

    audioContext = new AudioContext();
    analyser = audioContext.createAnalyser();
    masterGain = audioContext.createGain();

    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.86;
    frequencyData = new Uint8Array(analyser.frequencyBinCount);

    oscillatorA = audioContext.createOscillator();
    oscillatorB = audioContext.createOscillator();
    const gainA = audioContext.createGain();
    const gainB = audioContext.createGain();

    oscillatorA.type = "sine";
    oscillatorB.type = "triangle";
    oscillatorA.frequency.value = 46;
    oscillatorB.frequency.value = 69;
    gainA.gain.value = 0.055;
    gainB.gain.value = 0.018;
    masterGain.gain.value = 0.7;

    oscillatorA.connect(gainA).connect(analyser);
    oscillatorB.connect(gainB).connect(analyser);
    analyser.connect(masterGain).connect(audioContext.destination);
    oscillatorA.start();
    oscillatorB.start();

    /*
      Para usar audios reales:
      1. Crea un elemento Audio con una ruta de audio/tracks/.
      2. Usa audioContext.createMediaElementSource(audio).
      3. Conecta la fuente al analyser y el analyser a masterGain.
      Mantén el inicio dentro del clic de “Entrar” para respetar las políticas del navegador.
    */
  }

  async function start() {
    createAmbientAudio();
    if (!audioContext) return false;

    if (audioContext.state === "suspended") {
      await audioContext.resume();
    }

    isStarted = true;
    isMuted = false;
    masterGain.gain.setTargetAtTime(0.7, audioContext.currentTime, 0.12);
    return true;
  }

  async function toggleMute() {
    if (!isStarted) await start();
    if (!audioContext || !masterGain) return false;

    isMuted = !isMuted;
    masterGain.gain.setTargetAtTime(isMuted ? 0 : 0.7, audioContext.currentTime, 0.08);
    return !isMuted;
  }

  function getSpectrum() {
    if (!analyser || !frequencyData || isMuted) return null;
    analyser.getByteFrequencyData(frequencyData);
    return frequencyData;
  }

  // p5 se usa en modo instancia para evitar variables globales y facilitar su reemplazo.
  if (typeof window.p5 === "function") {
    new window.p5((sketch) => {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

      sketch.setup = () => {
        const canvas = sketch.createCanvas(window.innerWidth, window.innerHeight);
        canvas.parent("audio-canvas");
        canvas.attribute("aria-hidden", "true");
        sketch.pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
        sketch.noFill();
      };

      sketch.draw = () => {
        sketch.clear();
        const spectrum = getSpectrum();
        const columns = Math.max(24, Math.floor(window.innerWidth / 34));
        const time = reduceMotion.matches ? 0 : sketch.millis() * 0.00045;

        for (let i = 0; i < columns; i += 1) {
          const x = (i / (columns - 1)) * sketch.width;
          const audioValue = spectrum ? spectrum[Math.floor((i / columns) * spectrum.length)] / 255 : 0.12;
          const drift = sketch.noise(i * 0.13, time);
          const amplitude = sketch.map(audioValue + drift * 0.5, 0, 1.5, 16, sketch.height * 0.46);
          const phase = Math.sin(i * 0.45 + time * 8) * (reduceMotion.matches ? 3 : 24);
          const alpha = 28 + audioValue * 125;

          sketch.stroke(108 + audioValue * 70, 54 + drift * 55, 155 + audioValue * 90, alpha);
          sketch.strokeWeight(0.7 + audioValue * 1.8);
          sketch.beginShape();

          const steps = reduceMotion.matches ? 6 : 16;
          for (let step = 0; step <= steps; step += 1) {
            const y = (step / steps) * sketch.height;
            const curve = Math.sin(step * 0.72 + i * 0.21 + time * 5) * amplitude;
            const taper = Math.sin((step / steps) * Math.PI);
            sketch.curveVertex(x + curve * taper * 0.2 + phase, y);
          }

          sketch.endShape();
        }
      };

      sketch.windowResized = () => {
        sketch.resizeCanvas(window.innerWidth, window.innerHeight);
      };
    });
  }

  window.BatsAudio = {
    start,
    toggleMute,
    get isStarted() { return isStarted; },
    get isMuted() { return isMuted; }
  };
})();
