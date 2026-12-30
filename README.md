# Simulador de flotación

Un buque tanque low poly que flota de verdad: la presión del agua se suma en cada triángulo mojado del casco, y de ahí salen el calado, la escora, el asiento y la estabilidad.

**Abrir:** https://apedarned.github.io/ship-simulator/

También funciona sin internet: descargar la carpeta y abrir `index.html` con doble clic. En Windows, `Abrir simulador.cmd` abre además [Claude Code](https://claude.com/claude-code) al lado y recarga la página al cambiar un archivo.

- Cámara: arrastrar gira, Mayús + arrastrar o W A S D desplazan, rueda o Z / X acercan y alejan. En el teléfono, un dedo gira y dos desplazan y acercan. El botón **?** lo explica.
- Subir la altura del centro de gravedad y pulsar **Empujar** para ver cuándo deja de ser estable.

Las dimensiones del casco son aproximadas. Es un modelo para aprender, no para operar un buque real.

Usa [three.js](https://threejs.org) (licencia MIT, incluida en `lib/`).
