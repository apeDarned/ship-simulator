// EL AMBIENTE: humo, bandera, gaviotas y espuma. Solo adorno: la fisica no lo ve.
(() => {
  const { THREE } = TB_THREE;
  function crearAmbiente(scene, cuerpo, barco, mar) {
    const casco = barco.casco, D = casco.puntal, azar = (n) => { const s = Math.sin(n * 78.233) * 43758.5453; return s - Math.floor(s); };

    // Humo de la chimenea: bolas facetadas que suben, crecen y se apagan.
    const NH = 16, VIDA = 11, bola = new THREE.IcosahedronGeometry(1, 1), humo = [];
    for (let i = 0; i < NH; i++) {
      const m = new THREE.Mesh(bola, new THREE.MeshStandardMaterial({ color: '#8d8a86', flatShading: true, transparent: true, depthWrite: false }));
      m.visible = false; scene.add(m); humo.push({ m, nace: i * VIDA / NH, desde: null });
    }

    // Bandera en la popa.
    const lz = document.createElement('canvas'); lz.width = 210; lz.height = 120; const c = lz.getContext('2d');
    // El asta queda en el borde derecho de la imagen: el verde va junto al asta.
    ['#c8102e', '#ffffff', '#006341'].forEach((k, i) => { c.fillStyle = k; c.fillRect(i * 70, 0, 70, 120); });
    c.fillStyle = '#7a5230'; c.beginPath(); c.ellipse(105, 56, 13, 17, 0.4, 0, 7); c.fill(); c.beginPath(); c.ellipse(112, 44, 14, 8, -0.7, 0, 7); c.fill();
    c.strokeStyle = '#3f7a3a'; c.lineWidth = 5; c.beginPath(); c.arc(105, 60, 24, 0.35, 2.8); c.stroke();
    const tela = new THREE.CanvasTexture(lz); tela.colorSpace = THREE.SRGBColorSpace;
    const gb = new THREE.PlaneGeometry(10.5, 6, 8, 1).translate(-5.25, 0, 0);
    const bandera = new THREE.Mesh(gb, new THREE.MeshStandardMaterial({ map: tela, side: THREE.DoubleSide, flatShading: true, roughness: 0.9 }));
    bandera.position.set(-98.8, D + 9.6, 0); bandera.castShadow = true;
    const asta = new THREE.Mesh(new THREE.BoxGeometry(0.4, 13, 0.4), new THREE.MeshStandardMaterial({ color: '#e8e4d8' })); asta.position.set(-98.5, D + 6.4, 0);
    cuerpo.add(bandera, asta);

    // Gaviotas: dos alas que baten, dando vueltas cerca del barco.
    const matG = new THREE.MeshStandardMaterial({ color: '#ffffff', side: THREE.DoubleSide, flatShading: true, emissive: '#666666' });
    const ala = new THREE.BufferGeometry().setFromPoints([[1, 0, 0], [-1, 0, 0], [-0.3, 0, 4.2]].map((p) => new THREE.Vector3(...p))); ala.computeVertexNormals();
    const gaviotas = Array.from({ length: 7 }, (_, i) => {
      const g = new THREE.Group(), a = new THREE.Mesh(ala, matG), b = new THREE.Mesh(ala, matG); b.scale.z = -1; g.add(a, b); scene.add(g);
      return { g, a, b, r: 70 + 90 * azar(i + 1), alto: 48 + 34 * azar(i + 20), v: (0.09 + 0.06 * azar(i + 40)) * (i % 2 ? 1 : -1), f: 6.28 * azar(i + 60), cx: -60 + 120 * azar(i + 80) };
    });

    // Espuma: una cinta blanca donde el casco corta el agua.
    const MAX = 160, posE = new Float32Array(MAX * 18), ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(posE, 3));
    const espuma = new THREE.Mesh(ge, new THREE.MeshBasicMaterial({ color: '#eef7fa', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); espuma.frustumCulled = false; espuma.renderOrder = 2; scene.add(espuma);
    function moverEspuma(t) {
      const W = casco.vertices.map(barco.punto), h = W.map((p) => mar.superficie(p[0], p[2], t) - p[1]); let n = 0;
      for (const tr of casco.triangulos) {
        if (n >= MAX) break;
        const q = [];
        for (let i = 0; i < 3; i++) { const a = tr[i], b = tr[(i + 1) % 3]; if ((h[a] > 0) !== (h[b] > 0)) { const s = h[a] / (h[a] - h[b]); q.push(W[a].map((v, e) => v + s * (W[b][e] - v))); } }
        if (q.length !== 2) continue;
        const [A, B] = q, [a, b, cc] = tr.map((i) => W[i]), u = b.map((v, e) => v - a[e]), w = cc.map((v, e) => v - a[e]);
        let nx = u[1] * w[2] - u[2] * w[1], nz = u[0] * w[1] - u[1] * w[0]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
        const ancho = (p) => 1.5 + 0.9 * Math.sin(p[0] * 0.21 + t * 1.3) + 0.5 * Math.sin(p[2] * 0.4 - p[0] * 0.13 - t * 2.1), y = 0.5;
        const wa = ancho(A), wb = ancho(B), A2 = [A[0] + nx * wa, A[1], A[2] + nz * wa], B2 = [B[0] + nx * wb, B[1], B[2] + nz * wb];
        [A, B, A2, B, B2, A2].forEach((p, k) => { posE[n * 18 + k * 3] = p[0]; posE[n * 18 + k * 3 + 1] = p[1] + y; posE[n * 18 + k * 3 + 2] = p[2]; });
        n++;
      }
      ge.setDrawRange(0, n * 6); ge.attributes.position.needsUpdate = true;
    }

    function avanzar() {
      const t = barco.t, derecho = Math.abs(barco.lecturas().escora) < 60; // volcado, la chimenea no echa humo
      for (const [i, p] of humo.entries()) {
        const edad = (t + VIDA - p.nace) % VIDA;
        if (p.desde === null || edad < p.edad) p.desde = barco.punto([-88, D + 16.5, 0]);
        p.edad = edad; const k = edad / VIDA;
        p.m.visible = derecho; p.m.scale.setScalar(1.6 + 7.5 * k); p.m.material.opacity = 0.42 * (1 - k) * Math.min(1, edad * 2);
        p.m.position.set(p.desde[0] - 5.2 * edad + 1.5 * Math.sin(i * 2 + edad), p.desde[1] + 3.4 * edad ** 0.85, p.desde[2] - 1.6 * edad + 1.5 * Math.cos(i * 3 + edad)); p.m.rotation.set(i, edad * 0.2, i * 2);
      }
      const P = gb.attributes.position;
      for (let v = 0; v < P.count; v++) { const x = -P.getX(v); P.setZ(v, 0.13 * x * Math.sin(x * 0.75 - t * 4.2)); }
      P.needsUpdate = true;
      for (const o of gaviotas) {
        const a = o.f + o.v * t, bate = Math.sin(t * 5 + o.f * 9) * (0.5 + 0.5 * Math.sin(t * 0.7 + o.f * 5));
        o.g.position.set(barco.ancla.x + o.cx + o.r * Math.cos(a), o.alto + 3 * Math.sin(t * 0.5 + o.f), barco.ancla.z + o.r * Math.sin(a));
        o.g.rotation.set(0, -a - Math.sign(o.v) * Math.PI / 2, 0); o.a.rotation.x = -0.15 - 0.5 * bate; o.b.rotation.x = 0.15 + 0.5 * bate;
      }
      moverEspuma(t);
    }
    return { avanzar };
  }
  globalThis.Ambiente = { crearAmbiente };
})();
