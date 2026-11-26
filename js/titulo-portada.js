(function () {
  "use strict";

  const portada = document.querySelector("#inicio");
  const acceso = document.querySelector("#acceso");
  const logo = portada.querySelector("h1 img");
  const ecos = document.querySelector(".portada__ecos");
  const movimientoReducido = window.matchMedia("(prefers-reduced-motion: reduce)");
  const gl = ecos.getContext("webgl", { alpha: true, antialias: false });
  if (!gl) return;

  const mezcla = gl.getExtension("EXT_blend_minmax");
  gl.enable(gl.BLEND);
  if (mezcla) {
    gl.blendEquation(mezcla.MAX_EXT);
  } else {
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  const programa = gl.createProgram();
  const etapas = [
    [gl.VERTEX_SHADER, `
      attribute vec4 a_tinta;
      uniform vec4 u_caja;
      uniform vec2 u_vista;
      uniform vec2 u_tamano;
      uniform float u_progreso;
      varying float v_opacidad;

      void main() {
        vec2 origen = a_tinta.xy;
        float indice = floor(origen.x * 27.0 / 1024.0);
        float banda = (indice - 13.0) / 13.0;
        float borde = abs(banda);
        // Las franjas se forman de afuera hacia adentro y salen en cinco pulsos.
        float faseLocal = u_progreso - 0.38 * (1.0 - borde);
        float curvatura = smoothstep(0.0, 0.22, faseLocal);
        float unionFranjas = smoothstep(0.07, 0.34, faseLocal);
        float pulso = min(4.0, floor((1.0 - borde) * 5.0));
        float inicioPulso = 0.416 + 0.076 * pulso;
        float avancePulso = smoothstep(inicioPulso, inicioPulso + 0.22, u_progreso);
        float salida = 1.0 - (1.0 - avancePulso) * (1.0 - avancePulso);
        float altura = 137.0 + 76.0 * pow(borde, 1.4);
        float arco = sign(banda) * (4.0 + 23.0 * pow(borde, 1.3));
        bool franja = a_tinta.w < 0.0;
        float densidadTinta = franja ? -a_tinta.w - 1.0 : a_tinta.w;
        float brillo = pow(densidadTinta, 0.68);
        bool subtitulo = !franja && origen.y > 295.0;
        float alturaSubtitulo = clamp((origen.y - 300.0) / 70.0, 0.0, 1.0);
        float alturaOriginal = (origen.y - 185.0) / altura;
        float alturaTitulo = clamp(origen.y / 282.0, 0.0, 1.0);
        float alturaDestino = subtitulo ? mix(0.38, 0.94, alturaSubtitulo)
          : mix(-0.98, 0.53, alturaTitulo);
        float y = franja ? a_tinta.y : alturaOriginal;
        if (!franja) y = mix(alturaOriginal, alturaDestino, unionFranjas);
        float perfil = sqrt(max(0.0, 1.0 - y * y));
        float anchura = 10.0 - 6.0 * borde;
        float eje = 512.0 + banda * 488.0 + arco * perfil * perfil;
        vec2 posicion = origen;
        if (franja) {
          float crecimiento = smoothstep(0.06, 0.32, faseLocal);
          posicion = vec2(eje + a_tinta.z * perfil * anchura * crecimiento, 185.0 + altura * y);
          v_opacidad = brillo * crecimiento;
        } else {
          float celda = origen.x * 81.0 / 1024.0;
          float subfranja = mod(floor(celda), 3.0) - 1.0;
          float local = (fract(celda) - 0.5) * 12.64;
          float curva = arco * (0.25 + 0.75 * perfil * perfil);
          posicion.x = mix(origen.x, origen.x + curva, curvatura);
          posicion.x = mix(posicion.x,
            eje + subfranja * 12.64 * (1.0 - unionFranjas) + local * 0.8, unionFranjas);
          // La tinta de ambas líneas se ciñe a los extremos y se abre en el centro.
          posicion.y = 185.0 + altura * y;
          float remate = clamp(local / 6.32, -1.0, 1.0) * perfil * anchura;
          posicion.x = mix(posicion.x, eje + remate, unionFranjas);
          v_opacidad = mix(1.0, brillo, unionFranjas);
        }
        float mitad = franja ? a_tinta.z : origen.x - 512.0;
        float direccion = banda < 0.0 || (banda == 0.0 && mitad < 0.0) ? -1.0 : 1.0;
        posicion.x += direccion * (u_vista.x / u_caja.z) * 0.66 * salida;
        v_opacidad *= 1.0 - smoothstep(inicioPulso + 0.11, inicioPulso + 0.26, u_progreso);
        vec2 pantalla = u_caja.xy + posicion * u_caja.zw;
        gl_Position = vec4(pantalla / u_vista * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
        gl_PointSize = franja ? u_tamano.y : u_tamano.x;
      }`],
    [gl.FRAGMENT_SHADER, `
      precision mediump float;
      varying float v_opacidad;
      void main() {
        if (v_opacidad <= 0.0) discard;
        gl_FragColor = vec4(vec3(v_opacidad), v_opacidad);
      }`]
  ];
  for (const [tipo, codigo] of etapas) {
    const etapa = gl.createShader(tipo);
    gl.shaderSource(etapa, codigo);
    gl.compileShader(etapa);
    gl.attachShader(programa, etapa);
    gl.deleteShader(etapa);
  }
  gl.linkProgram(programa);
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) return;
  gl.useProgram(programa);

  const atributo = gl.getAttribLocation(programa, "a_tinta");
  const cajaUniforme = gl.getUniformLocation(programa, "u_caja");
  const vistaUniforme = gl.getUniformLocation(programa, "u_vista");
  const tamanoUniforme = gl.getUniformLocation(programa, "u_tamano");
  const progresoUniforme = gl.getUniformLocation(programa, "u_progreso");
  let cantidad = 0;
  let cuadro = 0;

  function preparar() {
    if (!logo.naturalWidth) return;
    const fuente = document.createElement("canvas");
    fuente.width = 1024;
    fuente.height = 370;
    const ctx = fuente.getContext("2d");
    ctx.drawImage(logo, 0, 0, fuente.width, fuente.height);
    const { data } = ctx.getImageData(0, 0, fuente.width, fuente.height);
    const puntos = [];
    const tinta = new Float32Array(27);
    for (let y = 0; y < fuente.height; y += 1) {
      for (let x = 0; x < fuente.width; x += 1) {
        const alfa = data[(y * fuente.width + x) * 4 + 3];
        if (alfa < 128) continue;
        const banda = Math.floor((x + .5) * tinta.length / fuente.width);
        tinta[banda] += alfa / 255;
        puntos.push(x + .5, y + .5, 0, banda);
      }
    }

    const maximo = Math.max(1, ...tinta);
    for (let i = 3; i < puntos.length; i += 4) puntos[i] = tinta[puntos[i]] / maximo;

    // Cada franja crece dentro de su propio contorno, en el lugar donde recibe luz.
    for (let banda = 0; banda < 27; banda += 1) {
      const centro = (banda + .5) * fuente.width / 27;
      for (let fila = 0; fila <= 340; fila += 1) {
        for (let columna = 0; columna <= 20; columna += 1) {
          puntos.push(centro, fila / 170 - 1, columna / 10 - 1, -1 - tinta[banda] / maximo);
        }
      }
    }
    cantidad = puntos.length / 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(puntos), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(atributo);
    gl.vertexAttribPointer(atributo, 4, gl.FLOAT, false, 0, 0);
    solicitar();
  }

  function dibujar() {
    cuadro = 0;
    const distancia = -portada.getBoundingClientRect().top;
    const alto = window.innerHeight;
    const ancho = window.innerWidth;
    const progreso = distancia / Math.max(1, alto * 1.26);
    const caja = logo.getBoundingClientRect();
    const animada = cantidad > 0 && !gl.isContextLost() && !acceso.open &&
      !movimientoReducido.matches && progreso > 0;
    const activa = animada && progreso < 1;
    ecos.hidden = !activa;
    logo.style.opacity = animada ? "0" : "";
    if (!activa) return;

    const densidad = Math.min(window.devicePixelRatio || 1, 2.5, Math.sqrt(5000000 / (ancho * alto)));
    const pixelesAncho = Math.round(ancho * densidad);
    const pixelesAlto = Math.round(alto * densidad);
    if (ecos.width !== pixelesAncho || ecos.height !== pixelesAlto) {
      ecos.width = pixelesAncho;
      ecos.height = pixelesAlto;
    }

    const escalaX = caja.width / 1024;
    const escalaY = caja.height / 370;
    gl.viewport(0, 0, pixelesAncho, pixelesAlto);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(cajaUniforme, caja.left, caja.top + distancia, escalaX, escalaY);
    gl.uniform2f(vistaUniforme, ancho, alto);
    gl.uniform2f(tamanoUniforme, Math.max(1, escalaX * densidad), Math.max(1.5, escalaX * densidad * 2.2));
    gl.uniform1f(progresoUniforme, progreso);
    gl.drawArrays(gl.POINTS, 0, cantidad);
  }

  function solicitar() {
    if (!cuadro) cuadro = requestAnimationFrame(dibujar);
  }

  window.addEventListener("scroll", solicitar, { passive: true });
  window.addEventListener("resize", solicitar);
  acceso.addEventListener("close", solicitar);
  ecos.addEventListener("webglcontextlost", solicitar);
  movimientoReducido.addEventListener("change", solicitar);
  if (logo.complete) preparar();
  else logo.addEventListener("load", preparar, { once: true });
})();
