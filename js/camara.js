// LA CAMARA: los mismos controles que Terrain Builder / City Builder.
// Raton: boton central gira, Mayus + central desplaza, rueda acerca. (Aqui el boton izquierdo tambien gira.)
// Teclado: W A S D desplazan, Z acerca, X aleja, Alt + mover el puntero gira. Tactil: un dedo gira, dos desplazan y acercan.
(() => {
  const { THREE } = TB_THREE, { clamp, degToRad } = THREE.MathUtils;
  const ARRIBA = new THREE.Vector3(0, 1, 0);
  const GIRO = 1, PASO_ZOOM = 0.0015, SUAVE_ZOOM = 14;           // velocidad de giro, de la rueda, y suavidad
  const TECLA_MOVER = 0.75, TECLA_ZOOM = 1.3, TECLA_SUAVE = 12;  // por segundo
  const DEDO_QUIETO_MS = 300, DEDO_PX = 10;
  // Va de casi horizontal a casi vertical y su centro no se aleja del mapa: asi nunca se pierde de vista.
  const LIMITES = { bajo: degToRad(3), alto: degToRad(84), lado: 0.08, arriba: 0.25, aire: 8 };
  const TECLAS = { KeyW: [0, 1, 0], KeyS: [0, -1, 0], KeyA: [-1, 0, 0], KeyD: [1, 0, 0], KeyZ: [0, 0, -1], KeyX: [0, 0, 1] }; // derecha, adelante, lejos
  const CLAVE = 'simulador-flotacion-camara';

  // lado: tamano del mapa en metros. suelo(x, z): altura del terreno o del agua.
  function crearCamara(lienzo, scene, { lado, suelo, bloqueada = () => false }) {
    const camara = new THREE.PerspectiveCamera(40, 1, 5, 12000);
    const u = lado / 40, DIST = [3 * u, 130 * u];
    const vista = { centro: new THREE.Vector3(), dist: 1, meta: 1 };
    const F = new THREE.Vector3(), D = new THREE.Vector3(), U = new THREE.Vector3(), C = new THREE.Vector3(), Q = new THREE.Quaternion();
    let nav = null, inicio = null, guardar = 0;

    const punto = document.createElement('canvas'); punto.width = punto.height = 32;
    const p2 = punto.getContext('2d'); p2.beginPath(); p2.arc(16, 16, 12, 0, 7); p2.fillStyle = '#0f9d8a'; p2.fill(); p2.lineWidth = 4; p2.strokeStyle = '#fff'; p2.stroke();
    const pivote = new THREE.Points(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3()]),
      new THREE.PointsMaterial({ size: 11, sizeAttenuation: false, map: new THREE.CanvasTexture(punto), transparent: true, alphaTest: 0.4, depthTest: false, depthWrite: false }));
    pivote.renderOrder = 20; pivote.visible = false; pivote.frustumCulled = false; scene.add(pivote);

    const elevacion = () => Math.asin(clamp(-F.set(0, 0, -1).applyQuaternion(camara.quaternion).y, -1, 1));
    const derecha = () => D.set(1, 0, 0).applyQuaternion(camara.quaternion);
    function girarEn(p, q) {
      camara.position.sub(p).applyQuaternion(q).add(p); vista.centro.sub(p).applyQuaternion(q).add(p); camara.quaternion.premultiply(q);
    }
    function mover(v) { camara.position.add(v); vista.centro.add(v); }
    function colocar() { camara.position.copy(vista.centro).addScaledVector(F.set(0, 0, -1).applyQuaternion(camara.quaternion), -vista.dist); }
    function sobreElMapa() {
      const c = vista.centro, mitad = lado / 2 + LIMITES.lado * vista.dist;
      const x = clamp(c.x, -mitad, mitad), z = clamp(c.z, -mitad, mitad), g = suelo(x, z), aire = LIMITES.arriba * vista.dist;
      mover(C.set(x - c.x, clamp(c.y, g - aire, g + aire) - c.y, z - c.z));
      // Si entraria en un monte, mira desde mas arriba alrededor del mismo centro.
      const falta = () => { const p = camara.position; return Math.max(Math.abs(p.x), Math.abs(p.z)) <= lado / 2 ? suelo(p.x, p.z) + LIMITES.aire - p.y : 0; };
      for (let el = elevacion(); falta() > 1e-6 && el < LIMITES.alto - 1e-6;) {
        const paso = Math.min(degToRad(1), LIMITES.alto - el);
        girarEn(C.copy(c), Q.setFromAxisAngle(derecha(), -paso)); el += paso;
      }
      const sube = Math.max(0, falta()); if (sube) mover(C.set(0, sube, 0));
    }
    function cambio() {
      sobreElMapa();
      clearTimeout(guardar);
      guardar = setTimeout(() => { try { sessionStorage.setItem(CLAVE, JSON.stringify({ pos: camara.position.toArray(), centro: vista.centro.toArray() })); } catch { /* sin memoria: da igual */ } }, 200);
    }
    function mirar(pos, centro) {
      camara.position.copy(pos); camara.lookAt(centro); vista.centro.copy(centro); vista.dist = vista.meta = pos.distanceTo(centro); cambio();
    }
    // Vista inicial. Recargar la pagina conserva la vista que hubiera.
    function empezar(pos, centro) {
      inicio = [pos.clone(), centro.clone()];
      try {
        const s = JSON.parse(sessionStorage.getItem(CLAVE));
        if (s && [...s.pos, ...s.centro].every(Number.isFinite)) { mirar(new THREE.Vector3(...s.pos), new THREE.Vector3(...s.centro)); return false; }
      } catch { /* vista inicial */ }
      centrar(); return true; // primera vez
    }
    function centrar() { mirar(...inicio); }

    function girar(dx, dy) { // el giro vertical se detiene justo en sus limites, por rapido que sea el gesto
      const k = 2 * Math.PI * GIRO / (lienzo.clientHeight || 1);
      girarEn(nav.pivote, Q.setFromAxisAngle(ARRIBA, -dx * k));
      const el = elevacion();
      girarEn(nav.pivote, Q.setFromAxisAngle(derecha(), el - clamp(el + dy * k, LIMITES.bajo, LIMITES.alto)));
      cambio();
    }
    function desplazar(dx, dy) {
      const w = 2 * vista.dist * Math.tan(degToRad(camara.fov / 2)) / (lienzo.clientHeight || 1);
      U.set(0, 1, 0).applyQuaternion(camara.quaternion).multiplyScalar(dy * w);
      mover(derecha().multiplyScalar(-dx * w).add(U)); cambio();
    }
    const zoom = (f) => { vista.meta = clamp(vista.meta * f, ...DIST); };

    // ---------- teclado y avance suave: se llama una vez por cuadro ----------
    const pulsadas = new Set(), deslizar = [0, 0];
    function avanzar(dt) {
      dt = Math.min(0.05, dt);
      const quiere = [0, 0, 0];
      for (const c of pulsadas) TECLAS[c].forEach((v, k) => { quiere[k] += v; });
      const largo = Math.hypot(quiere[0], quiere[1]) || 1, suave = 1 - Math.exp(-TECLA_SUAVE * dt); // en diagonal no va mas rapido
      for (const k of [0, 1]) deslizar[k] += (quiere[k] / largo - deslizar[k]) * suave;
      if (Math.hypot(...deslizar) > 0.01) {
        derecha(); D.y = 0; D.normalize(); U.crossVectors(ARRIBA, D);
        mover(D.multiplyScalar(deslizar[0]).addScaledVector(U, deslizar[1]).multiplyScalar(TECLA_MOVER * vista.dist * dt)); cambio();
        if (nav?.alt) verPivote(nav.pivote.copy(vista.centro));
      } else if (!pulsadas.size) deslizar.fill(0);
      if (quiere[2]) zoom(Math.exp(quiere[2] * TECLA_ZOOM * dt));
      if (vista.dist !== vista.meta) {
        vista.dist += (vista.meta - vista.dist) * (1 - Math.exp(-SUAVE_ZOOM * dt));
        if (Math.abs(vista.meta - vista.dist) < vista.dist * 1e-4) vista.dist = vista.meta;
        colocar(); cambio();
      }
    }
    function verPivote(p) { pivote.position.copy(p); pivote.visible = true; }
    function empezarGiro(e, extra) {
      nav = { id: e.pointerId, modo: 'girar', x: e.clientX, y: e.clientY, pivote: vista.centro.clone(), ...extra };
      if (nav.modo === 'girar') verPivote(nav.pivote);
      lienzo.style.cursor = nav.modo === 'girar' ? 'grabbing' : 'move';
    }
    function terminar() { nav = null; pivote.visible = false; lienzo.style.cursor = ''; }
    const finAlt = () => { if (nav?.alt) terminar(); };
    window.addEventListener('keydown', (e) => {
      if (bloqueada() || e.ctrlKey || e.metaKey || !TECLAS[e.code]) return;
      if (e.target instanceof Element && e.target.matches('input[type="number"], input[type="text"], textarea')) return;
      pulsadas.add(e.code); e.preventDefault();
    });
    window.addEventListener('keyup', (e) => { pulsadas.delete(e.code); if (e.key === 'Alt') finAlt(); if (e.key === 'Meta') pulsadas.clear(); });
    window.addEventListener('blur', () => { pulsadas.clear(); finAlt(); });
    window.addEventListener('pointermove', (e) => { // Alt + mover el puntero: gira sin pulsar ningun boton
      if (nav?.alt) {
        if (!e.altKey) return finAlt();
        const dx = e.clientX - nav.x, dy = e.clientY - nav.y; nav.x = e.clientX; nav.y = e.clientY;
        if (dx || dy) girar(dx, dy);
      } else if (e.altKey && !e.buttons && e.pointerType !== 'touch' && e.target === lienzo && !nav) empezarGiro(e, { alt: true });
    }, true);

    // ---------- raton ----------
    lienzo.addEventListener('wheel', (e) => {
      e.preventDefault();
      zoom(Math.exp(e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1) * PASO_ZOOM));
    }, { passive: false });
    lienzo.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' || e.button > 1) return;
      finAlt(); if (nav) return;
      e.preventDefault(); lienzo.setPointerCapture(e.pointerId);
      empezarGiro(e, { modo: e.shiftKey ? 'desplazar' : 'girar' });
    });
    lienzo.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || !nav || nav.alt || e.pointerId !== nav.id) return;
      const dx = e.clientX - nav.x, dy = e.clientY - nav.y; nav.x = e.clientX; nav.y = e.clientY;
      if (dx || dy) (nav.modo === 'girar' ? girar : desplazar)(dx, dy);
    });
    const soltar = (e) => { if (e.pointerType !== 'touch' && nav && !nav.alt && e.pointerId === nav.id) terminar(); };
    lienzo.addEventListener('pointerup', soltar); lienzo.addEventListener('pointercancel', soltar);
    lienzo.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
    lienzo.addEventListener('contextmenu', (e) => e.preventDefault());

    // ---------- tactil ----------
    const dedos = new Map(); let modo = null, dos = null, espera = 0;
    const pareja = () => { const [a, b] = [...dedos.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) }; };
    const girarConDedo = (id) => { clearTimeout(espera); if (modo !== 'toque') return; const p = dedos.get(id); modo = 'girar'; empezarGiro({ pointerId: id, clientX: p.x, clientY: p.y }); };
    lienzo.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      e.preventDefault(); lienzo.setPointerCapture(e.pointerId);
      dedos.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
      if (dedos.size === 1) { modo = 'toque'; espera = setTimeout(() => girarConDedo(e.pointerId), DEDO_QUIETO_MS); }
      else if (dedos.size === 2) { clearTimeout(espera); terminar(); modo = 'dos'; dos = pareja(); }
    });
    lienzo.addEventListener('pointermove', (e) => {
      const p = dedos.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      if (modo === 'dos' && dedos.size === 2) {
        const ya = pareja(); desplazar(ya.x - dos.x, ya.y - dos.y);
        vista.dist = vista.meta = clamp(vista.dist * dos.d / ya.d, ...DIST); colocar(); cambio(); dos = ya;
      } else if (modo === 'toque' && Math.hypot(p.x - p.x0, p.y - p.y0) > DEDO_PX) girarConDedo(e.pointerId);
      else if (modo === 'girar' && nav && (dx || dy)) girar(dx, dy);
    });
    const levantar = (e) => {
      if (!dedos.delete(e.pointerId)) return;
      clearTimeout(espera);
      if (dedos.size) { modo = 'nada'; terminar(); return; } // el dedo que queda no hace nada hasta levantarse
      modo = null; dos = null; if (nav) terminar();
    };
    lienzo.addEventListener('pointerup', levantar); lienzo.addEventListener('pointercancel', levantar);

    return { camara, vista, empezar, centrar, mirar, avanzar, elevacion };
  }
  globalThis.Camara = { crearCamara };
})();
