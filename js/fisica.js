// LA FISICA: un cuerpo rigido que flota.
// El agua empuja cada triangulo mojado del casco: fuerza = densidad x g x carga x area, hacia dentro.
// Al sumar todos sale el empuje de Arquimedes y su momento; el calado, la escora y el asiento salen solos.
// Unidades: metros, toneladas, segundos (la fuerza queda en kilonewtons). No depende del dibujo.
(() => {
  const G = 9.81, RHO = 1.025; // agua de mar, t/m3
  const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

  function crearBarco(casco, mar, { toneladas, KG, XG = 0, ZG = 0, x = 0, z = 0, rumbo = 0 }) {
    const b = {
      casco, mar, toneladas,
      G: [XG, KG, ZG],           // centro de gravedad, en ejes del barco (cambialo con cambiarPeso)
      pos: [x, 0, z],            // donde esta G en el mundo
      q: [1, 0, 0, 0],           // orientacion (cuaternion w x y z)
      vel: [0, 0, 0], giro: [0, 0, 0], // velocidad (mundo) y velocidad angular (ejes del barco)
      t: 0, empuje: { volumen: 0, centro: [0, 0, 0], fuerza: [0, 0, 0], momento: [0, 0, 0] },
      ancla: { x, z, rumbo: rumbo * Math.PI / 180, activa: true }, // un tiron suave para que no se vaya del mapa
      amortiguacion: { alcance: 0.25, balance: 0.06, cabeceo: 0.25 }, // fraccion de la critica
      externas: [],
    };

    const matriz = () => {
      const [w, i, j, k] = b.q;
      return [1 - 2 * (j * j + k * k), 2 * (i * j - k * w), 2 * (i * k + j * w),
        2 * (i * j + k * w), 1 - 2 * (i * i + k * k), 2 * (j * k - i * w),
        2 * (i * k - j * w), 2 * (j * k + i * w), 1 - 2 * (i * i + j * j)];
    };
    const aMundo = (R, v) => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]];
    const aBarco = (R, v) => [R[0] * v[0] + R[3] * v[1] + R[6] * v[2], R[1] * v[0] + R[4] * v[1] + R[7] * v[2], R[2] * v[0] + R[5] * v[1] + R[8] * v[2]];
    // Un punto del barco (ejes del barco, desde la quilla) en el mundo.
    b.punto = (p) => { const r = aMundo(matriz(), resta(p, b.G)); return [r[0] + b.pos[0], r[1] + b.pos[1], r[2] + b.pos[2]]; };

    // Presion del agua sobre el casco, triangulo a triangulo. Momento respecto a G.
    b.calcularEmpuje = (agua = mar, t = b.t) => {
      const F = [0, 0, 0], M = [0, 0, 0];
      const W = casco.vertices.map(b.punto), H = W.map((p) => agua.carga(p[0], p[1], p[2], t));
      let vol = 0; const cen = [0, 0, 0];
      const mojado = (A, B, C, ha, hb, hc) => { // los tres vertices bajo el agua
        const n = cruz(resta(B, A), resta(C, A)); // vector: 2 x area, hacia fuera
        const s = ha + hb + hc, f = -RHO * G * s / 6;
        const dF = [n[0] * f, n[1] * f, n[2] * f];
        // Punto de aplicacion exacto para una presion que varia en linea recta.
        const r = [0, 1, 2].map((e) => (s > 1e-12 ? ((A[e] * (s + ha) + B[e] * (s + hb) + C[e] * (s + hc)) / (4 * s)) : A[e]) - b.pos[e]);
        const m = cruz(r, dF);
        for (let e = 0; e < 3; e++) { F[e] += dF[e]; M[e] += m[e]; }
        const dv = -n[1] * s / 6; // columna de agua sobre (o bajo) este triangulo
        vol += dv; cen[0] += dv * (r[0] + b.pos[0]); cen[2] += dv * (r[2] + b.pos[2]);
        const hh = (ha * ha + hb * hb + hc * hc + ha * hb + hb * hc + hc * ha) / 12;
        cen[1] += -n[1] * -hh / 2; // altura del centro, exacta en agua plana
      };
      for (const [ia, ib, ic] of casco.triangulos) {
        const P = [W[ia], W[ib], W[ic]], h = [H[ia], H[ib], H[ic]];
        const dentro = (h[0] > 0) + (h[1] > 0) + (h[2] > 0);
        if (!dentro) continue;
        if (dentro === 3) { mojado(...P, ...h); continue; }
        // Cortado por la superficie: se queda la parte de abajo.
        const poli = [];
        for (let i = 0; i < 3; i++) {
          const j = (i + 1) % 3;
          if (h[i] > 0) poli.push([P[i], h[i]]);
          if ((h[i] > 0) !== (h[j] > 0)) {
            const s = h[i] / (h[i] - h[j]);
            poli.push([P[i].map((v, e) => v + s * (P[j][e] - v)), 0]);
          }
        }
        for (let i = 1; i < poli.length - 1; i++) mojado(poli[0][0], poli[i][0], poli[i + 1][0], poli[0][1], poli[i][1], poli[i + 1][1]);
      }
      return { fuerza: F, momento: M, volumen: vol, centro: vol > 1e-9 ? cen.map((v) => v / vol) : [...b.pos] };
    };

    // Inercia del barco solo, segun radios de giro habituales (balance 0.38 manga; cabeceo y guinada 0.25 eslora).
    const inercia = () => {
      const m = b.toneladas;
      return [m * (0.38 * casco.manga) ** 2, m * (0.25 * casco.eslora) ** 2, m * (0.25 * casco.eslora) ** 2];
    };
    // Al moverse, el barco arrastra agua: pesa mas para acelerar. Factores aproximados por eje (x proa, y arriba, z estribor).
    b.masaAgregada = { mover: [1.05, 1.8, 1.6], girar: [1.2, 1.6, 1.7] };

    const calma = Mar.crearMar({ altura: 0 });
    // Lo coloca derecho y a flote en agua en calma, y mide su rigidez para calcular la amortiguacion.
    b.reiniciar = () => {
      const r = b.ancla.rumbo;
      b.q = [Math.cos(r / 2), 0, -Math.sin(r / 2), 0]; b.vel = [0, 0, 0]; b.giro = [0, 0, 0]; b.externas = [];
      b.pos = [b.ancla.x, 0, b.ancla.z];
      let bajo = -30, alto = 30;
      for (let i = 0; i < 50; i++) {
        b.pos[1] = (bajo + alto) / 2;
        if (b.calcularEmpuje(calma).volumen * RHO > b.toneladas) bajo = b.pos[1]; else alto = b.pos[1];
      }
      medirRigidez();
      b.empuje = b.calcularEmpuje();
    };
    let rigidez = { alcance: 1, cabeceo: 1, balance: 1 };
    function medirRigidez() {
      const y = b.pos[1], q = [...b.q], d = 0.01;
      const f = (dy) => { b.pos[1] = y + dy; return b.calcularEmpuje(calma).fuerza[1]; };
      const alcance = (f(-0.05) - f(0.05)) / 0.1; b.pos[1] = y;
      const mom = (eje) => { b.q = q; girarLocal(eje, d); const m = aBarco(matriz(), b.calcularEmpuje(calma).momento); b.q = [...q]; return -m[eje] / d; };
      const balance = mom(0), cabeceo = mom(2);
      const minimo = b.toneladas * G * 0.3; // si es inestable no hay rigidez: se usa un valor pequeno
      rigidez = { alcance: Math.max(alcance, 1), balance: Math.max(balance, minimo), cabeceo: Math.max(cabeceo, minimo) };
    }
    function girarLocal(eje, ang) { const w = [0, 0, 0]; w[eje] = ang; sumarGiro(w); }
    function sumarGiro(w) { // q = q x giro pequeno, en ejes del barco
      const a = Math.hypot(...w); if (a < 1e-12) return;
      const s = Math.sin(a / 2) / a, [w1, x1, y1, z1] = b.q, w2 = Math.cos(a / 2), x2 = w[0] * s, y2 = w[1] * s, z2 = w[2] * s;
      const q = [w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2, w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2, w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2, w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2];
      const n = Math.hypot(...q); b.q = q.map((v) => v / n);
    }

    // Cambia el peso o el centro de gravedad sin teletransportar el casco.
    b.cambiarPeso = ({ toneladas = b.toneladas, XG = b.G[0], KG = b.G[1], ZG = b.G[2] }) => {
      const nuevo = b.punto([XG, KG, ZG]);
      b.toneladas = toneladas; b.G = [XG, KG, ZG]; b.pos = nuevo;
    };
    // Empuja el barco: fuerza [x, y, z] del mundo en kN, en un punto del barco, durante unos segundos.
    b.aplicarFuerza = (fuerza, punto, segundos = 1) => b.externas.push({ fuerza, punto, hasta: b.t + segundos });

    b.paso = (dt) => {
      const R = matriz(), m = b.toneladas, I = inercia(), ma = b.masaAgregada;
      const e = b.empuje = b.calcularEmpuje();
      const F = [e.fuerza[0], e.fuerza[1] - m * G, e.fuerza[2]], M = [...e.momento];
      b.externas = b.externas.filter((x) => x.hasta > b.t);
      for (const x of b.externas) {
        const r = resta(b.punto(x.punto), b.pos), mm = cruz(r, x.fuerza);
        for (let i = 0; i < 3; i++) { F[i] += x.fuerza[i]; M[i] += mm[i]; }
      }
      if (b.ancla.activa) {
        const k = m * (2 * Math.PI / 90) ** 2; // vuelve a su sitio en un periodo de unos 90 s
        F[0] += k * (b.ancla.x - b.pos[0]); F[2] += k * (b.ancla.z - b.pos[2]);
        const rumbo = Math.atan2(R[6], R[0]), falta = Math.atan2(Math.sin(b.ancla.rumbo - rumbo), Math.cos(b.ancla.rumbo - rumbo));
        M[1] -= I[1] * (2 * Math.PI / 90) ** 2 * falta;
      }
      // Rozamiento con el agua, en ejes del barco. Solo cuenta la parte mojada.
      const mojado = Math.min(1, e.volumen * RHO / m), v = aBarco(R, b.vel), w = b.giro, a = b.amortiguacion;
      const f = aBarco(R, F), mo = aBarco(R, M), critica = (k, masa) => 2 * Math.sqrt(k * masa);
      f[0] -= mojado * m * 0.05 * v[0];
      f[1] -= mojado * a.alcance * critica(rigidez.alcance, m * ma.mover[1]) * v[1];
      f[2] -= mojado * m * 0.12 * v[2];
      mo[0] -= mojado * a.balance * critica(rigidez.balance, I[0] * ma.girar[0]) * w[0] * (1 + 4 * Math.abs(w[0]));
      mo[1] -= mojado * I[1] * 0.12 * w[1];
      mo[2] -= mojado * a.cabeceo * critica(rigidez.cabeceo, I[2] * ma.girar[2]) * w[2];
      // Aceleracion = fuerza / masa; luego velocidad; luego posicion.
      const ac = aMundo(R, f.map((x, i) => x / (m * ma.mover[i])));
      const Iw = w.map((x, i) => x * I[i] * ma.girar[i]), gir = cruz(w, Iw);
      for (let i = 0; i < 3; i++) {
        b.vel[i] += ac[i] * dt; b.pos[i] += b.vel[i] * dt;
        w[i] += (mo[i] - gir[i]) / (I[i] * ma.girar[i]) * dt;
      }
      sumarGiro(w.map((x) => x * dt));
      b.t += dt;
    };

    // Lo que leeria un marino. Escora positiva = a estribor. Asiento positivo = mas calado a popa.
    b.lecturas = () => {
      const R = matriz(), proa = -b.punto([casco.xProa, 0, 0])[1], popa = -b.punto([casco.xPopa, 0, 0])[1];
      return { calado: (proa + popa) / 2, caladoProa: proa, caladoPopa: popa, asiento: popa - proa,
        escora: Math.atan2(-R[5], R[4]) * 180 / Math.PI, desplazamiento: b.empuje.volumen * RHO };
    };
    b.reiniciar();
    return b;
  }
  globalThis.Fisica = { crearBarco, G, RHO };
})();
