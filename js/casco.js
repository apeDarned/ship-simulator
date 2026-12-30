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
    [58, 0.96, 1, 1, 0, PUNTAL], [72, 0.78, 0.94, 1, 0, 16.8], [84, 0.42, 0.66, 0.92, 0, 17.8, 3.6], [93, 0.13, 0.27, 0.68, 0.3, 19, 6.2],
  ]; // el ultimo numero, si esta, es la altura del pantoque
  // Delante de la ultima cuaderna el casco se divide en dos: arriba la roda, abajo el bulbo. Puntos [x, y, z] de estribor.
  const RODA = { cubierta: [101, 20.2, 2.4], flotacion: [97, 12, 0.7], pie: [95.5, 9.6, 0.35], centro: [95.3, 9, 0] };
  const BULBO = [ // x, altura y media manga del costado, altura y media manga del fondo, altura de la quilla y del lomo
    [96.5, 4.4, 3.4, 1.0, 1.9, 0.6, 7.1], [99.5, 4.7, 2.9, 1.7, 1.5, 1.3, 7.4], [101.3, 4.9, 1.6, 3.1, 0.9, 2.8, 6.7],
  ];
  function crearCasco() {
    const vertices = [], triangulos = [], zonas = []; // zona: 'fondo', 'costado' o 'cubierta', para el color
    for (const [x, f, w, d, q, c, pantoque] of CUADERNAS) {
      const m = MANGA / 2, yw = Math.max(9.5, q + 0.35 * (c - q)), yp = pantoque ?? q + Math.min(2.4, (yw - q) / 2);
      const medio = [[f * m * 0.88, q], [w * m, yp], [w * m, yw], [d * m, c]];
      for (const [z, y] of [...medio].reverse()) vertices.push([x, y, -z]);
      vertices.push([x, q, 0]);
      for (const [z, y] of medio) vertices.push([x, y, z]);
    }
    const P = 9, tri = (a, b, c, zona) => { triangulos.push([a, b, c]); zonas.push(zona); };
    // Une dos contornos con el mismo numero de puntos. La diagonal se invierte en estribor: asi las dos bandas
    // son un espejo exacto y el barco flota derecho.
    const unir = (A, B, zona) => A.forEach((a, i) => {
      const n = (i + 1) % A.length, b = A[n], c = B[i], d = B[n], zo = zona(i);
      if (vertices[a][2] + vertices[b][2] <= 0) { tri(a, c, b, zo); tri(b, c, d, zo); } else { tri(a, c, d, zo); tri(a, d, b, zo); }
    });
    const ULT = CUADERNAS.length - 1, anillo = (s) => Array.from({ length: P }, (_, i) => s * P + i);
    for (let s = 0; s < ULT; s++) unir(anillo(s), anillo(s + 1), (i) => (i === 8 ? 'cubierta' : i === 0 || i === 7 ? 'costado' : 'fondo'));
    for (let i = 1; i < P - 1; i++) tri(0, i, i + 1, i === 1 || i === 7 ? 'costado' : 'fondo'); // espejo de popa

    // Proa: el contorno de la ultima cuaderna se parte por una linea a la altura del pantoque.
    const punto = (x, y, z) => vertices.push([x, y, z]) - 1, u = ULT * P, par = ([x, y, z]) => [punto(x, y, -z), punto(x, y, z)];
    const medio = punto(vertices[u + 2][0], vertices[u + 2][1], 0);
    const [c0, c1] = par(RODA.cubierta), [f0, f1] = par(RODA.flotacion), [p0, p1] = par(RODA.pie), ce = punto(...RODA.centro);
    unir([u, u + 1, u + 2, medio, u + 6, u + 7, u + 8], [c0, f0, p0, ce, p1, f1, c1], (i) => (i === 6 ? 'cubierta' : i === 0 || i === 5 ? 'costado' : 'fondo'));
    for (const [a, b, c, z] of [[c0, f1, f0, 'costado'], [c0, c1, f1, 'costado'], [f0, p1, p0, 'fondo'], [f0, f1, p1, 'fondo'], [p0, p1, ce, 'fondo']]) tri(a, b, c, z);
    let antes = [u + 2, u + 3, u + 4, u + 5, u + 6, medio];
    for (const [x, yc, zc, yf, zf, yq, yl] of BULBO) {
      const [a0, a1] = par([x, yc, zc]), [b0, b1] = par([x, yf, zf]), q = punto(x, yq, 0), l = punto(x, yl, 0);
      const ahora = [a0, b0, q, b1, a1, l]; unir(antes, ahora, () => 'fondo'); antes = ahora;
    }
    for (let i = 1; i < 5; i++) tri(antes[0], antes[i + 1], antes[i], 'fondo');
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
