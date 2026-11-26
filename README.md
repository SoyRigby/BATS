# BATS

Experiencia audiovisual sobre los murciélagos de la Ciudad de México.

## Vista previa

Sirve la carpeta del proyecto con Live Server y abre `index.html`. El sitio no requiere compilación ni dependencias externas.

## Ajustes del recorrido

- `css/styles.css` define los tamaños y las capas de cada sección. Las clases `.onda--…` permiten ajustar el tamaño, la posición y la opacidad de cada onda.
- `js/ondas.js` dibuja las formas de onda en Canvas 2D y mezcla los fondos fijos al pasar entre secciones. Solo anima las capas visibles, a un máximo de 30 cuadros por segundo. El reproductor permite alternar entre animación y texturas estáticas. Con movimiento reducido, las texturas estáticas son la opción inicial.
- `js/scroll.js` vincula el carrusel, las apariciones del mapa y el deslizamiento de los perfiles con el desplazamiento vertical.
- `js/audio-visualizer.js` reproduce en bucle la grabación del USGS y prepara las muestras de amplitud que el lienzo dibuja según el tiempo de reproducción.
- `fuentes/BATS-Regular.otf` se usa en los encabezados. La portada usa `img/figma/portada.svg` mientras se termina la fuente del logotipo.
