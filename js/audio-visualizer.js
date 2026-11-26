(function () {
  "use strict";

  let audioContext = null;
  let analyser = null;
  let masterGain = null;
  let oscillatorA = null;
  let oscillatorB = null;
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
    if (!isStarted) return start();
    if (!audioContext || !masterGain) return false;

    isMuted = !isMuted;
    masterGain.gain.setTargetAtTime(isMuted ? 0 : 0.7, audioContext.currentTime, 0.08);
    return !isMuted;
  }

  window.BatsAudio = {
    start,
    toggleMute,
    get isStarted() { return isStarted; },
    get isMuted() { return isMuted; }
  };
})();
