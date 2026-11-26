(function () {
  "use strict";

  const audio = document.querySelector("#grabacion");
  const boton = document.querySelector("#sonido");
  const aviso = document.querySelector("#aviso-sonido");
  const intervalo = .008;
  let paso = intervalo;
  let picos = null;
  let espectro = null;

  function prepararEspectro(datos, amplitudes) {
    const tamano = 1024;
    const salto = Math.round(datos.sampleRate * .04);
    const cantidad = Math.ceil(datos.length / salto);
    const bandas = [100, 210, 430, 850, 1650, 3100, 5600, 9400, 14500];
    const canales = Array.from({ length: datos.numberOfChannels }, (_, i) => datos.getChannelData(i));
    const ventana = Float32Array.from({ length: tamano }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / (tamano - 1)));
    const muestras = new Float32Array(tamano);
    const valores = bandas.map(() => new Float32Array(cantidad));
    const coeficientes = bandas.map((frecuencia) => [.78, 1, 1.28].map((factor) =>
      2 * Math.cos(2 * Math.PI * frecuencia * factor / datos.sampleRate)));

    // Goertzel mide la energía de frecuencias concretas en cada ventana de audio.
    for (let cuadro = 0; cuadro < cantidad; cuadro += 1) {
      for (let i = 0; i < tamano; i += 1) {
        const posicion = (cuadro * salto + i - tamano / 2 + datos.length) % datos.length;
        let muestra = 0;
        for (const canal of canales) muestra += canal[posicion];
        muestras[i] = muestra * ventana[i];
      }
      coeficientes.forEach((banda, indice) => {
        let energia = 0;
        for (const coeficiente of banda) {
          let anterior = 0;
          let previo = 0;
          for (const muestra of muestras) {
            const actual = muestra + coeficiente * anterior - previo;
            previo = anterior;
            anterior = actual;
          }
          energia += anterior ** 2 + previo ** 2 - coeficiente * anterior * previo;
        }
        valores[indice][cuadro] = Math.sqrt(Math.max(0, energia));
      });
    }

    const pesos = [.24, .32, .46, .64, .86, 1, 1, .82, .53];
    const pisos = valores.map((banda) => banda.slice().sort()[Math.floor(cantidad * .75)] * 1.35);
    const referencia = Math.max(...valores.map((banda, i) => (Math.max(...banda) - pisos[i]) * pesos[i]));
    valores.forEach((banda, indice) => {
      let suavizado = 0;
      // Pasar por el final antes del inicio conserva la continuidad del bucle.
      for (let i = -12; i < cantidad; i += 1) {
        const j = (i + cantidad) % cantidad;
        const energia = Math.max(0, banda[j] - pisos[indice]) * pesos[indice];
        const nivel = referencia > 0 ? Math.log1p(18 * energia / referencia) / Math.log1p(18) : 0;
        suavizado += (nivel - suavizado) * (nivel > suavizado ? .42 : .17);
        if (i >= 0) banda[i] = suavizado;
      }
    });
    const intervaloEspectro = salto / datos.sampleRate;
    const ataques = Float32Array.from({ length: cantidad }, (_, i) => {
      const inicio = Math.floor(i * intervaloEspectro / paso);
      const fin = Math.min(amplitudes.length, Math.ceil((i + 1) * intervaloEspectro / paso));
      let pico = 0;
      for (let j = inicio; j < fin; j += 1) pico = Math.max(pico, amplitudes[j]);
      return pico;
    });
    const ordenados = ataques.slice().sort();
    const umbral = Math.min(.82, ordenados[Math.floor(cantidad * .6)] + .07);
    let impulso = 0;
    for (let i = -12; i < cantidad; i += 1) {
      const j = (i + cantidad) % cantidad;
      const nivel = Math.min(1, Math.max(0, (ataques[j] - umbral) / (1 - umbral)) ** .7 * 1.25);
      // Ataque rápido y caída más lenta para que el chirrido se alcance a ver.
      impulso += (nivel - impulso) * (nivel > impulso ? .86 : .20);
      if (i >= 0) ataques[i] = impulso;
    }
    return { bandas: valores, ataques, intervalo: intervaloEspectro };
  }

  function actualizarBoton() {
    const suena = !audio.muted && !audio.paused;
    const accion = suena ? "Silenciar sonido" : "Activar sonido";
    boton.dataset.silenciado = String(!suena);
    boton.setAttribute("aria-label", accion);
    boton.title = accion;
  }

  async function iniciar(conSonido) {
    audio.muted = !conSonido;
    aviso.hidden = true;
    try {
      await audio.play();
    } catch {
      audio.muted = true;
      aviso.hidden = !conSonido;
    }
    actualizarBoton();
  }

  async function prepararOnda() {
    const respuesta = await fetch(audio.currentSrc || audio.src);
    if (!respuesta.ok) throw new Error("No se pudo cargar la grabación.");
    const contexto = new OfflineAudioContext(1, 1, 44100);
    const datos = await contexto.decodeAudioData(await respuesta.arrayBuffer());
    const muestrasPorPico = Math.round(intervalo * datos.sampleRate);
    paso = muestrasPorPico / datos.sampleRate;
    const valores = new Float32Array(Math.ceil(datos.length / muestrasPorPico));
    let maximo = 0;
    for (let canal = 0; canal < datos.numberOfChannels; canal += 1) {
      const muestras = datos.getChannelData(canal);
      for (let i = 0; i < valores.length; i += 1) {
        const fin = Math.min(muestras.length, (i + 1) * muestrasPorPico);
        let pico = valores[i];
        for (let j = i * muestrasPorPico; j < fin; j += 1) {
          pico = Math.max(pico, Math.abs(muestras[j]));
        }
        valores[i] = pico;
        maximo = Math.max(maximo, pico);
      }
    }
    if (maximo > 0) {
      const compresionVisual = 64;
      const escala = Math.log1p(compresionVisual);
      for (let i = 0; i < valores.length; i += 1) {
        valores[i] = Math.log1p(compresionVisual * valores[i] / maximo) / escala;
      }
    }
    picos = valores;
    espectro = prepararEspectro(datos, valores);
  }

  boton.addEventListener("click", () => {
    if (audio.paused) {
      iniciar(true);
    } else {
      audio.muted = !audio.muted;
    }
  });
  audio.addEventListener("volumechange", actualizarBoton);
  audio.addEventListener("playing", actualizarBoton);
  audio.addEventListener("pause", actualizarBoton);
  prepararOnda().catch((error) => console.warn("No se pudo preparar la forma de onda.", error));

  window.BatsAudio = {
    iniciar,
    get senal() {
      if (!picos || audio.paused || !Number.isFinite(audio.duration)) return null;
      return { picos, paso, espectro, tiempo: audio.currentTime, duracion: audio.duration };
    }
  };
})();
