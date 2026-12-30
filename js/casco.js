// EL CASCO: la misma malla se dibuja y se usa para calcular la flotacion.
// Ejes del barco: x hacia proa, y hacia arriba (0 = quilla), z hacia estribor. Metros.
(() => {
  // Inspirado en el buque tanque Guadalupe Victoria II. Eslora y manga: de un registro publico de un "Victoria II"
  // que parece ser el mismo buque, sin confirmar. Puntal y formas: ESTIMADOS a ojo. Quien lo mando sabe mas.
  const ESLORA = 202, MANGA = 28.4, PUNTAL = 16.5;
  // Cada cuaderna: x, media manga (0 a 1) en fondo, flotacion y cubierta, altura de la quilla y de la cubierta.
  const recta = (x) => [x, 1, 1, 1, 0, PUNTAL];
  const CUADERNAS = [
    [-101, 0.22, 0.62, 0.85, 9, 17], [-92, 0.32, 0.82, 0.95, 4, 16.8], [-78, 0.64, 0.95, 1, 0, PUNTAL], [-60, 0.93, 1, 1, 0, PUNTAL],
    recta(-45), recta(-30), recta(-15), recta(0), recta(15), recta(30), recta(45),
    [58, 0.96, 1, 1, 0, PUNTAL], [72, 0.78, 0.94, 1, 0, 16.8], [84, 0.45, 0.70, 0.92, 0, 17.8], [93, 0.16, 0.34, 0.68, 0.3, 19], [101, 0.02, 0.05, 0.18, 8, 20.2],
  ];
  function crearCasco() {
    const vertices = [], triangulos = [], zonas = []; // zona: 'fondo', 'costado' o 'cubierta', para el color
    for (const [x, f, w, d, q, c] of CUADERNAS) {
      const m = MANGA / 2, yw = Math.max(9.5, q + 0.35 * (c - q)), yp = q + Math.min(2.4, (yw - q) / 2);
      const medio = [[f * m * 0.88, q], [w * m, yp], [w * m, yw], [d * m, c]];
      for (const [z, y] of [...medio].reverse()) vertices.push([x, y, -z]);
      vertices.push([x, q, 0]);
      for (const [z, y] of medio) vertices.push([x, y, z]);
    }
    const P = 9, tri = (a, b, c, zona) => { triangulos.push([a, b, c]); zonas.push(zona); };
    for (let s = 0; s < CUADERNAS.length - 1; s++) for (let i = 0; i < P; i++) {
      const j = (i + 1) % P, a = s * P + i, b = s * P + j, c = a + P, d = b + P;
      const zona = i === 8 ? 'cubierta' : i === 0 || i === 7 ? 'costado' : 'fondo';
      // La diagonal se invierte en estribor: asi las dos bandas son un espejo exacto y el barco flota derecho.
      if (i < 4 || i === 8) { tri(a, c, b, zona); tri(b, c, d, zona); } else { tri(a, c, d, zona); tri(a, d, b, zona); }
    }
    const u = (CUADERNAS.length - 1) * P, zt = (i) => (i === 1 || i === 7 ? 'costado' : 'fondo');
    for (let i = 1; i < P - 1; i++) { tri(0, i, i + 1, zt(i)); tri(u, u + i + 1, u + i, zt(i)); } // popa y proa
    // Las caras deben mirar hacia fuera: si el volumen sale negativo, se giran todas.
    let v = 0;
    for (const [a, b, c] of triangulos) {
      const [A, B, C] = [vertices[a], vertices[b], vertices[c]];
      v += A[0] * (B[1] * C[2] - B[2] * C[1]) + A[1] * (B[2] * C[0] - B[0] * C[2]) + A[2] * (B[0] * C[1] - B[1] * C[0]);
    }
    if (v < 0) for (const t of triangulos) t.reverse();
    return { vertices, triangulos, zonas, cuadernas: CUADERNAS, eslora: ESLORA, manga: MANGA, puntal: PUNTAL, xProa: 97, xPopa: -97 };
  }
  globalThis.Casco = { crearCasco };
})();
