// Comprueba la fisica contra formulas conocidas.
//   node pruebas/fisica.mjs            todo
//   node pruebas/fisica.mjs caja       una parte: caja, calma, peso u olas (se pueden correr a la vez)
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
for (const f of ['config', 'mar', 'casco', 'fisica']) vm.runInThisContext(readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8'), f);
const parte = process.argv[2], toca = (p) => !parte || parte === p;
let mal = 0;
const ver = (nombre, sale, espera, tol) => { const ok = Math.abs(sale - espera) <= tol; if (!ok) mal++; console.log(`${ok ? 'ok  ' : 'MAL '} ${nombre}: ${sale.toFixed(4)} (esperado ${espera.toFixed(4)} ± ${tol})`); };
const calma = Mar.crearMar({ altura: 0 });
const correr = (b, s, cada) => { for (let i = 0; i < s * 120; i++) { b.paso(1 / 120); cada?.(b); } };
const escorar = (b, g) => { const a = g * Math.PI / 360; b.q = [Math.cos(a), Math.sin(a), 0, 0]; };
const GM = (b) => { b.reiniciar(); escorar(b, 0.5); const m = -b.calcularEmpuje(calma).momento[0]; b.reiniciar(); return m / (b.toneladas * 9.81 * Math.sin(0.5 * Math.PI / 180)); };

// 1. Una caja de 60 x 12 x 8 m: todo se puede calcular a mano.
if (toca('caja')) {
const v = []; for (const x of [-30, 30]) for (const y of [0, 8]) for (const z of [-6, 6]) v.push([x, y, z]);
const tri = [[0,1,3],[0,3,2],[4,6,7],[4,7,5],[0,4,5],[0,5,1],[2,3,7],[2,7,6],[0,2,6],[0,6,4],[1,5,7],[1,7,3]];
const vol = tri.reduce((s, [a, b, c]) => { const [A, B, C] = [v[a], v[b], v[c]]; return s + (A[0]*(B[1]*C[2]-B[2]*C[1]) + A[1]*(B[2]*C[0]-B[0]*C[2]) + A[2]*(B[0]*C[1]-B[1]*C[0])) / 6; }, 0);
if (vol < 0) tri.forEach((t) => t.reverse());
ver('caja: volumen de la malla', Math.abs(vol), 5760, 1e-6);
const T = 4, m = 60 * 12 * T * 1.025;
const caja = Fisica.crearBarco({ vertices: v, triangulos: tri, eslora: 60, manga: 12, xProa: 30, xPopa: -30 }, calma, { toneladas: m, KG: 3.5 });
ver('caja: calado', caja.lecturas().calado, T, 1e-3);
ver('caja: centro de empuje (KB)', caja.empuje.centro[1] + T, T / 2, 1e-3);
ver('caja: GM = KB + BM - KG', GM(caja), T / 2 + 144 / (12 * T) - 3.5, 0.005);
caja.cambiarPeso({ KG: 5.5 }); ver('caja: GM negativo con el peso alto', GM(caja), -0.5, 0.005);

}
// 2. El barco.
const nuevo = (o = {}, mar = calma) => Fisica.crearBarco(Casco.crearCasco(), mar, { ...CONFIG.barco, ...o });
let b = nuevo(); const gm = GM(b), l0 = b.lecturas();
{ // el casco debe ser estanco y simetrico: cada arista, una vez en cada sentido; cada punto, con su espejo
  const { vertices: ve, triangulos: tr } = Casco.crearCasco(), ar = new Map();
  for (const t of tr) t.forEach((a, i) => { const k = a + '>' + t[(i + 1) % 3]; ar.set(k, (ar.get(k) || 0) + 1); });
  ver('casco: aristas abiertas', [...ar].filter(([k, n]) => n !== 1 || ar.get(k.split('>').reverse().join('>')) !== 1).length, 0, 0);
  ver('casco: puntos sin espejo', ve.filter((p) => !ve.some((o) => o[0] === p[0] && o[1] === p[1] && o[2] === -p[2])).length, 0, 0);
}
console.log('     barco: calado', l0.calado.toFixed(2), 'GM', gm.toFixed(2), 'KB', (b.empuje.centro[1] + l0.calado).toFixed(2), 'XB', b.empuje.centro[0].toFixed(2));
if (toca('calma')) {
correr(b, 300); const l = b.lecturas();
ver('en calma, desplaza lo que pesa', l.desplazamiento, CONFIG.barco.toneladas, 1);
ver('en calma, sin escora', l.escora, 0, 0.01);
ver('en calma, acaba quieto', Math.hypot(...b.vel, ...b.giro), 0, 1e-3);
b.reiniciar(); escorar(b, 5); let cruces = [], ant = 5;
correr(b, 60, () => { const e = b.lecturas().escora; if (ant > 0 && e <= 0) cruces.push(b.t); ant = e; });
ver('periodo de balance', cruces[2] - cruces[1], 2 * Math.PI * Math.sqrt((0.38 * 28.4) ** 2 * 1.2 / (9.81 * gm)), 0.5);
}
if (toca('peso')) {
b = nuevo(); b.cambiarPeso({ ZG: 0.2 }); correr(b, 300);
ver('peso 20 cm a estribor: tan(escora) = GG1 / GM', b.lecturas().escora, Math.atan(0.2 / gm) * 180 / Math.PI, 0.15);
b = nuevo(); b.cambiarPeso({ KG: 16 }); b.aplicarFuerza([0, 0, 3000], [0, 22, 0], 2); correr(b, 400);
console.log('     KG 16 tras un empujon: escora', b.lecturas().escora.toFixed(1)); if (Math.abs(b.lecturas().escora) < 3) mal++;
}
if (toca('olas')) for (const [altura, longitud, direccion] of [[2, 160, 35], [5, 200, 90], [8, 200, 0]]) {
  b = nuevo({}, Mar.crearMar({ altura, longitud, direccion })); let e = 0, a = 0, d = 0;
  correr(b, 600, () => { const x = b.lecturas(); e = Math.max(e, Math.abs(x.escora)); a = Math.max(a, Math.abs(x.asiento)); d = Math.max(d, Math.hypot(b.pos[0], b.pos[2])); });
  const bien = [e, a, d].every(Number.isFinite) && d < 60; if (!bien) mal++;
  console.log(`${bien ? 'ok  ' : 'MAL '} olas ${altura} m / ${longitud} m / ${direccion}°, 10 min: escora max ${e.toFixed(1)}°, asiento max ${a.toFixed(1)} m, deriva max ${d.toFixed(1)} m`);
}
console.log(mal ? `${mal} MAL` : 'TODO BIEN'); process.exit(mal ? 1 : 0);
