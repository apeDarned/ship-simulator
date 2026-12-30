// EL MAR: suma de tres olas de aguas profundas. No dibuja nada; solo dice como es el agua en cada punto.
// Ejes: x y z en metros, "y" hacia arriba, y = 0 es el nivel del agua en calma.
(() => {
  const G = 9.81;
  function crearMar({ altura = 0, longitud = 90, direccion = 0 } = {}) {
    const mar = { altura, longitud, direccion, olas: [], actualizar, superficie, carga };
    function actualizar() {
      // Cada ola: parte de la altura, parte de la longitud, desvio de la direccion.
      mar.olas = [[0.65, 1, 0], [0.25, 0.62, 28], [0.10, 0.41, -40]].map(([parte, largo, giro], n) => {
        const k = 2 * Math.PI / (mar.longitud * largo), a = (mar.direccion + giro) * Math.PI / 180;
        return { A: mar.altura / 2 * parte, k, kx: k * Math.cos(a), kz: k * Math.sin(a),
          w: Math.sqrt(G * k), fase: n * 2.1 }; // las olas largas corren mas: w = raiz(g k)
      });
    }
    // Altura del agua en (x, z) en el instante t.
    function superficie(x, z, t) {
      let h = 0;
      for (const o of mar.olas) h += o.A * Math.cos(o.kx * x + o.kz * z - o.w * t + o.fase);
      return h;
    }
    // Presion del agua en un punto, en metros de columna de agua. Negativa = el punto esta fuera del agua.
    // En calma es la profundidad (-y). El efecto de cada ola se apaga con la profundidad: e^(k y).
    function carga(x, y, z, t) {
      let h = -y;
      const prof = Math.min(y, 0);
      for (const o of mar.olas) if (o.A) h += o.A * Math.exp(o.k * prof) * Math.cos(o.kx * x + o.kz * z - o.w * t + o.fase);
      return h;
    }
    actualizar();
    return mar;
  }
  globalThis.Mar = { crearMar };
})();
