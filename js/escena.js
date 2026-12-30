// EL DIBUJO: cielo, terreno, agua, barco y flechas. Lee la fisica, nunca la cambia.
(() => {
  const { THREE, GLTFLoader } = TB_THREE;
  const azar = (n) => { const s = Math.sin(n) * 43758.5453; return s - Math.floor(s); };
  const facetado = (o) => new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.9, ...o });

  function crearEscena(lienzo) {
    const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    const scene = new THREE.Scene();
    const cielo = document.createElement('canvas'); cielo.width = 2; cielo.height = 256;
    const c2 = cielo.getContext('2d'), gr = c2.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#8fc1de'); gr.addColorStop(1, '#f3e9d8'); c2.fillStyle = gr; c2.fillRect(0, 0, 2, 256);
    scene.background = new THREE.CanvasTexture(cielo); scene.background.colorSpace = THREE.SRGBColorSpace;
    scene.add(new THREE.HemisphereLight('#ffffff', '#8a7a66', 1.6));
    const sol = new THREE.DirectionalLight('#fff4e0', 2.3);
    sol.position.set(-440, 640, 400); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.6;
    Object.assign(sol.shadow.camera, { left: -860, right: 860, top: 860, bottom: -860, near: 20, far: 2000 });
    scene.add(sol);

    // ---------- terreno ----------
    const terreno = new THREE.Group(); scene.add(terreno);
    const tierra = { lado: 1200, fondo: -75, color: '#3d8fc6', opacidad: 0.8 };
    function islaProvisional() {
      const N = 24, L = 1200, u = L / N, H = [], pos = [], col = [];
      const alto = (i, j) => { const d = Math.hypot((i + 1) / 13, (j + 1) / 7.5); return d < 1 ? 6 + 150 * (1 - d) ** 1.4 + azar(i * 7.3 + j * 3.1) * 14 : -55 * Math.min(1, (d - 1) * 1.7) - 3 - azar(i * 5.1 + j * 9.7) * 6; };
      for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H.push(alto(i, j));
      const color = new THREE.Color();
      const tri = (...p) => {
        const y = p.reduce((s, q) => s + q[1], 0) / 3;
        color.set(y > 85 ? '#9a938a' : y > 12 ? '#7ea65a' : y > -8 ? '#e2cd98' : '#b99b6b');
        for (const q of p) { pos.push(...q); col.push(color.r, color.g, color.b); }
      };
      const P = (i, j) => [i * u - L / 2, H[j * (N + 1) + i], j * u - L / 2], F = tierra.fondo;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { tri(P(i, j), P(i, j + 1), P(i + 1, j)); tri(P(i + 1, j), P(i, j + 1), P(i + 1, j + 1)); }
      const pared = (a, b) => { const a0 = [a[0], F, a[2]], b0 = [b[0], F, b[2]]; tri(a, b, a0); tri(b, b0, a0); };
      for (let k = 0; k < N; k++) { pared(P(k, 0), P(k + 1, 0)); pared(P(k + 1, N), P(k, N)); pared(P(0, k + 1), P(0, k)); pared(P(N, k), P(N, k + 1)); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
      const suelo = new THREE.Mesh(g, facetado({ vertexColors: true, side: THREE.DoubleSide }));
      const muelle = new THREE.Mesh(new THREE.BoxGeometry(260, 60, 45), facetado({ color: '#a9a298' })); muelle.position.set(-300, -23, -205);
      terreno.add(suelo, muelle);
      for (const m of [suelo, muelle]) { m.castShadow = m.receiveShadow = true; }
    }
    async function cargarTerreno() {
      if (!globalThis.TERRENO_GLB) return islaProvisional();
      const bytes = Uint8Array.from(atob(TERRENO_GLB), (c) => c.charCodeAt(0));
      const gltf = await new GLTFLoader().parseAsync(bytes.buffer, '');
      let datos = null, agua = null;
      gltf.scene.traverse((o) => {
        if (o.userData.terrainBuilder) datos = o.userData.terrainBuilder;
        if (o.name === 'Water') agua = o;
        if (o.isMesh) o.castShadow = o.receiveShadow = true;
      });
      if (agua) agua.removeFromParent(); // esta agua es una foto fija: aqui se dibuja la del mar
      const k = CONFIG.metrosPorUnidad, nivel = datos?.water?.height ?? -1;
      gltf.scene.scale.setScalar(k); gltf.scene.position.y = -nivel * k; // el nivel del agua queda en y = 0
      terreno.add(gltf.scene);
      const caja = new THREE.Box3().setFromObject(gltf.scene);
      tierra.lado = (datos?.size ?? 40) * k; tierra.fondo = caja.min.y;
      if (datos?.water) { tierra.color = datos.water.color; tierra.opacidad = datos.water.opacity; }
    }

    // Mapa de alturas (terreno y muelle, o el agua si esta mas alta), para que la camara no se meta en la tierra.
    function mapaDeAlturas() {
      const N = 120, L = tierra.lado, alto = new Float32Array(N * N), v = [0, 1, 2].map(() => new THREE.Vector3());
      const a = (x) => (x / L + 0.5) * N - 0.5;
      terreno.updateMatrixWorld(true);
      terreno.traverse((m) => {
        if (!m.isMesh) return;
        const p = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : p.count;
        for (let t = 0; t < n; t += 3) {
          v.forEach((q, k) => q.fromBufferAttribute(p, ix ? ix.getX(t + k) : t + k).applyMatrix4(m.matrixWorld));
          const [A, B, C] = v, det = (B.z - C.z) * (A.x - C.x) + (C.x - B.x) * (A.z - C.z);
          if (Math.abs(det) < 1e-6 || Math.max(A.y, B.y, C.y) <= 0) continue;
          const x = v.map((q) => a(q.x)), z = v.map((q) => a(q.z));
          for (let j = Math.max(0, Math.ceil(Math.min(...z))); j <= Math.min(N - 1, Math.max(...z)); j++) for (let i = Math.max(0, Math.ceil(Math.min(...x))); i <= Math.min(N - 1, Math.max(...x)); i++) {
            const X = ((i + 0.5) / N - 0.5) * L, Z = ((j + 0.5) / N - 0.5) * L;
            const s = ((B.z - C.z) * (X - C.x) + (C.x - B.x) * (Z - C.z)) / det, r = ((C.z - A.z) * (X - C.x) + (A.x - C.x) * (Z - C.z)) / det;
            if (s >= -1e-6 && r >= -1e-6 && s + r <= 1 + 1e-6) alto[j * N + i] = Math.max(alto[j * N + i], s * A.y + r * B.y + (1 - s - r) * C.y);
          }
        }
      });
      const celda = (x) => Math.min(N - 1, Math.max(0, Math.floor((x / L + 0.5) * N)));
      return (x, z) => alto[celda(z) * N + celda(x)];
    }

    // ---------- agua ----------
    let agua = null;
    function crearAgua() {
      const N = 60, L = tierra.lado - 1, u = L / N, idx = [], pos = [], S = (N + 1) ** 2;
      for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) pos.push(i * u - L / 2, 0, j * u - L / 2);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; if ((i + j) % 2) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); }
      const borde = []; // paredes del agua: cada punto del borde y su pareja en el fondo
      for (let k = 0; k <= N; k++) borde.push(k); for (let k = 1; k <= N; k++) borde.push(k * (N + 1) + N);
      for (let k = N - 1; k >= 0; k--) borde.push(N * (N + 1) + k); for (let k = N - 1; k >= 0; k--) borde.push(k * (N + 1));
      borde.forEach((v) => pos.push(pos[3 * v], tierra.fondo + 0.5, pos[3 * v + 2]));
      for (let k = 0; k < borde.length - 1; k++) idx.push(borde[k], borde[k + 1], S + k, borde[k + 1], S + k + 1, S + k);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.length).fill(1), 3)); // crestas claras, valles oscuros
      const m = new THREE.Mesh(g, facetado({ vertexColors: true, color: tierra.color, roughness: 0.18, metalness: 0.05, transparent: true, opacity: tierra.opacidad, depthWrite: false }));
      m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
      agua = { g, S };
    }
    function moverAgua(mar, t) {
      const a = agua.g.attributes.position.array, col = agua.g.attributes.color.array;
      for (let v = 0; v < agua.S; v++) { // el rizo de 40 cm es solo un adorno: la fisica no lo ve
        const rizo = 0.4 * Math.sin(t * 1.7 + azar(v * 12.9898) * 6.283);
        const h = mar.superficie(a[3 * v], a[3 * v + 2], t), claro = 1 + Math.max(-0.22, Math.min(0.5, 0.13 * h + 0.12 * rizo));
        a[3 * v + 1] = h + rizo;
        col[3 * v] = claro * claro; col[3 * v + 1] = claro; col[3 * v + 2] = claro;
      }
      agua.g.attributes.position.needsUpdate = agua.g.attributes.color.needsUpdate = true;
    }

    // ---------- barco ----------
    const nave = new THREE.Group(); scene.add(nave); // el origen del grupo es G
    const cuerpo = new THREE.Group(); nave.add(cuerpo);
    function crearNave(casco) {
      const colores = { fondo: '#a83a2e', costado: '#25282d', cubierta: '#8a4a3c' }, pos = [], col = [], c = new THREE.Color();
      casco.triangulos.forEach((t, n) => { c.set(colores[casco.zonas[n]]); for (const v of t) { pos.push(...casco.vertices[v]); col.push(c.r, c.g, c.b); } });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
      cuerpo.add(new THREE.Mesh(g, facetado({ vertexColors: true })));
      const pieza = (x, y, z, l, h, a, color) => { const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, a), facetado({ color })); m.position.set(x, y + h / 2, z); cuerpo.add(m); return m; };
      const D = casco.puntal, blanco = '#f2efe6', naranja = '#d9762b', tubo = '#b8b2a4';
      // Cubierta de petrolero: tuberias a lo largo, tomas de carga en el centro y grua de mangueras.
      for (const z of [-2.4, 0, 2.4]) pieza(3, D + 1, z, 118, 0.8, 0.8, tubo);
      for (let x = -50; x <= 60; x += 11) pieza(x, D - 0.1, 0, 0.7, 1.2, 7, '#7d5a4c');
      for (const x of [-4, 0, 4]) pieza(x, D + 1.2, 0, 1, 1, 23, tubo);
      for (const x of [-40, -20, 20, 40]) for (const z of [-8, 8]) pieza(x, D - 0.1, z, 3, 1.6, 3, '#6b3a30'); // bocas de tanque
      pieza(-10, D, 0, 2, 11, 2, blanco); pieza(-10, D + 11, 0, 3, 3, 3, naranja); const pluma = pieza(-1, D + 11, 0, 18, 1, 1, blanco); pluma.rotation.z = 0.12;
      // Castillo de popa: alojamiento, puente con borde naranja y chimenea.
      pieza(-76, D - 0.1, 0, 22, 5, 25, blanco); pieza(-75, D + 5, 0, 17, 9, 22, blanco); pieza(-74, D + 14, 0, 13, 3.4, 28, blanco);
      pieza(-67.4, D + 15, 0, 0.5, 1.5, 25, '#2a3a46'); pieza(-74, D + 17.4, 0, 13.6, 1, 28.6, naranja);
      for (const y of [6.5, 9.2, 11.9]) pieza(-66.4, D + y, 0, 0.4, 0.9, 17, '#2a3a46');
      pieza(-88, D - 0.1, 0, 7, 14, 7, naranja); pieza(-88, D + 13.9, 0, 7.1, 2, 7.1, '#2b2b2b');
      pieza(-74, D + 18.4, 0, 0.9, 10, 0.9, '#3a3a3a'); pieza(-74, D + 24, 0, 0.7, 0.7, 6, '#3a3a3a');
      pieza(86, D + 1, 0, 1.1, 15, 1.1, blanco); pieza(86, D + 12, 0, 0.8, 0.8, 5, blanco); // palo de proa
      // El nombre, pegado a la chapa de las dos amuras.
      const lz = document.createElement('canvas'); lz.width = 1024; lz.height = 128; const t2 = lz.getContext('2d');
      t2.fillStyle = '#f4f1e8'; t2.font = 'bold 84px Arial, sans-serif'; t2.textAlign = 'center'; t2.textBaseline = 'middle'; t2.fillText('GUADALUPE VICTORIA II', 512, 68, 1000);
      const letrero = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(lz), transparent: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      letrero.map.colorSpace = THREE.SRGBColorSpace;
      const s0 = casco.cuadernas.findIndex((q) => q[0] === 58), V = (i, k) => new THREE.Vector3(...casco.vertices[i * 9 + k]);
      const largo = [58, 72, 84].map((x) => (x - 58) / 26); // el nombre ocupa dos planchas seguidas
      for (const [wl, cub, z] of [[7, 8, 1], [1, 0, -1]]) for (const n of [0, 1]) { // estribor, babor
        const en = (u, v) => V(s0 + n, wl).lerp(V(s0 + n + 1, wl), u).lerp(V(s0 + n, cub).lerp(V(s0 + n + 1, cub), u), v).add(new THREE.Vector3(0.04, 0, 0.15 * z));
        const p = [en(0, 0.5), en(1, 0.5), en(1, 0.92), en(0, 0.92)], a = z > 0 ? largo[n] : 1 - largo[n], b = z > 0 ? largo[n + 1] : 1 - largo[n + 1];
        const gn = new THREE.BufferGeometry().setFromPoints(p); gn.setAttribute('uv', new THREE.Float32BufferAttribute([a, 0, b, 0, b, 1, a, 1], 2)); gn.setIndex(z > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
        cuerpo.add(new THREE.Mesh(gn, letrero));
      }
      cuerpo.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
    }
    // Flechas: G (peso, roja, hacia abajo) y B (empuje, verde, hacia arriba). Se ven a traves del casco.
    const flechas = new THREE.Group(); scene.add(flechas);
    const flecha = (color, signo) => {
      const gr = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true });
      const bola = new THREE.Mesh(new THREE.SphereGeometry(2, 10, 8), mat), palo = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1, 6), mat), punta = new THREE.Mesh(new THREE.ConeGeometry(2.2, 6, 8), mat);
      if (signo < 0) punta.rotation.x = Math.PI;
      gr.add(bola, palo, punta); gr.traverse((m) => { m.renderOrder = 10; }); flechas.add(gr);
      return (p, largo) => { gr.position.set(...p); palo.scale.y = Math.max(0.01, largo); palo.position.y = signo * largo / 2; punta.position.y = signo * largo; };
    };
    const flechaG = flecha('#e0342b', -1), flechaB = flecha('#1fa35a', 1);

    function dibujar(barco, mar, camara) {
      const w = lienzo.clientWidth, h = lienzo.clientHeight, pr = renderer.getPixelRatio();
      if (lienzo.width !== Math.floor(w * pr) || lienzo.height !== Math.floor(h * pr)) { renderer.setSize(w, h, false); camara.aspect = w / h; camara.updateProjectionMatrix(); }
      moverAgua(mar, barco.t);
      nave.position.set(...barco.pos); const [qw, qx, qy, qz] = barco.q; nave.quaternion.set(qx, qy, qz, qw);
      cuerpo.position.set(-barco.G[0], -barco.G[1], -barco.G[2]);
      const escala = 45 / (CONFIG.barco.toneladas * Fisica.G);
      flechaG(barco.pos, barco.toneladas * Fisica.G * escala); flechaB(barco.empuje.centro, Math.max(0, barco.empuje.fuerza[1]) * escala);
      renderer.render(scene, camara);
    }
    return { cargarTerreno, crearAgua, crearNave, dibujar, mapaDeAlturas, flechas, tierra, scene, cuerpo };
  }
  globalThis.Escena = { crearEscena };
})();
