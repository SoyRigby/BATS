(() => {
  const ladoMaximo = 1680;

  function tramar(imagen) {
    const escala = ladoMaximo / Math.max(imagen.naturalWidth, imagen.naturalHeight);
    const lienzo = document.createElement("canvas");
    const ancho = lienzo.width = Math.max(1, Math.round(imagen.naturalWidth * escala));
    const alto = lienzo.height = Math.max(1, Math.round(imagen.naturalHeight * escala));
    const contexto = lienzo.getContext("2d");
    if (!contexto) return;

    contexto.drawImage(imagen, 0, 0, ancho, alto);
    const pixeles = contexto.getImageData(0, 0, ancho, alto);
    const { data } = pixeles;
    const luminosidad = Float32Array.from({ length: ancho * alto }, (_, i) => {
      const r = i * 4;
      return .2126 * data[r] + .7152 * data[r + 1] + .0722 * data[r + 2];
    });

    function difundir(x, y, error) {
      if (x < 0 || x >= ancho || y >= alto) return;
      const i = y * ancho + x;
      if (data[i * 4 + 3]) luminosidad[i] += error;
    }

    // Floyd–Steinberg en zigzag conserva los tonos sin orientar toda la trama hacia un lado.
    for (let y = 0; y < alto; y += 1) {
      const direccion = y % 2 ? -1 : 1;
      for (let paso = 0; paso < ancho; paso += 1) {
        const x = direccion === 1 ? paso : ancho - 1 - paso;
        const i = y * ancho + x;
        const r = i * 4;
        if (!data[r + 3]) continue;
        const nivel = luminosidad[i] >= 128 ? 255 : 0;
        data[r] = data[r + 1] = data[r + 2] = nivel;
        const error = (luminosidad[i] - nivel) * data[r + 3] / (16 * 255);
        difundir(x + direccion, y, error * 7);
        difundir(x - direccion, y + 1, error * 3);
        difundir(x, y + 1, error * 5);
        difundir(x + direccion, y + 1, error);
      }
    }

    contexto.putImageData(pixeles, 0, 0);
    imagen.src = lienzo.toDataURL();
    imagen.classList.add("tramada");
  }

  for (const imagen of document.querySelectorAll(".consejo img:not([data-tramado-original]), .perfil__imagen img")) {
    const preparar = () => {
      if (!imagen.naturalWidth) return;
      try {
        tramar(imagen);
      } catch {
        // La imagen original y su gradiente siguen disponibles.
      }
    };
    if (imagen.complete) preparar();
    else imagen.addEventListener("load", preparar, { once: true });
  }
})();
