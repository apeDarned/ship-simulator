// Une todo: configuracion, mar, barco, dibujo y panel.
(async () => {
  const $ = (id) => document.getElementById(id);
  const mar = Mar.crearMar(CONFIG.mar), casco = Casco.crearCasco();
  const barco = Fisica.crearBarco(casco, mar, { ...CONFIG.barco, ...CONFIG.fondeadero });
  const escena = Escena.crearEscena($('lienzo'));
  try { await escena.cargarTerreno(); } catch (e) { $('aviso').textContent = 'No se pudo leer el terreno: ' + e.message; }
  escena.crearAgua(); escena.crearNave(casco);
  const ayuda = $('ayuda'), { THREE } = TB_THREE;
  const camara = Camara.crearCamara($('lienzo'), escena.scene, { lado: escena.tierra.lado, suelo: escena.mapaDeAlturas(), bloqueada: () => ayuda.open });
  const centro = new THREE.Vector3(CONFIG.fondeadero.x, 8, CONFIG.fondeadero.z);
  const lejos = 520 * Math.min(1.8, Math.max(1, 0.9 * innerHeight / innerWidth)); // en una pantalla vertical, mas lejos
  const casa = new THREE.Vector3(0.638, 0.352, 0.685).normalize().multiplyScalar(lejos).add(centro);
  const primeraVez = camara.empezar(casa, centro);
  const ambiente = Ambiente.crearAmbiente(escena.scene, escena.cuerpo, barco, mar);

  // Entrada: la camara sale de la proa y se aleja hasta la vista inicial. Solo la primera vez, o con #entrada en la direccion.
  let entrada = null;
  if ((primeraVez || location.hash === '#entrada') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    entrada = { t: 0, dura: 11 }; document.body.classList.add('entrada');
    const saltar = () => { if (entrada) { entrada = null; document.body.classList.remove('entrada'); } };
    for (const e of ['pointerdown', 'wheel', 'keydown']) addEventListener(e, saltar, { capture: true, once: true });
  }
  function moverEntrada(dt) {
    entrada.t += Math.min(0.05, dt);
    const k = Math.min(1, entrada.t / entrada.dura), s = k * k * k * (k * (6 * k - 15) + 10), mezcla = (a, b) => a + (b - a) * s;
    const alcance = Math.max(1, lejos / 520), az = mezcla(1.28, 0.75), alt = mezcla(0.07, 0.36), dist = mezcla(165 * alcance, lejos);
    const c = new THREE.Vector3(centro.x + mezcla(72, 0), mezcla(11, 8), centro.z);
    camara.mirar(new THREE.Vector3(Math.sin(az) * Math.cos(alt), Math.sin(alt), Math.cos(az) * Math.cos(alt)).multiplyScalar(dist).add(c), c);
    if (k === 1) { entrada = null; document.body.classList.remove('entrada'); }
  }
  $('centrar').addEventListener('click', camara.centrar);
  $('verAyuda').addEventListener('click', () => ayuda.showModal());
  ayuda.addEventListener('click', (e) => { if (e.target === ayuda || e.target.id === 'cerrarAyuda') ayuda.close(); });

  // ---------- panel ----------
  const control = (id, valor, unidad, decimales, alCambiar) => {
    const r = $(id), poner = () => { $(id + 'V').textContent = Number(r.value).toFixed(decimales) + ' ' + unidad; };
    r.value = valor; poner();
    r.addEventListener('input', () => { poner(); alCambiar(Number(r.value)); });
    return (v) => { r.value = v; poner(); };
  };
  const cambiaMar = (clave) => (v) => { mar[clave] = v; mar.actualizar(); };
  control('altura', mar.altura, 'm', 1, cambiaMar('altura'));
  control('longitud', mar.longitud, 'm', 0, cambiaMar('longitud'));
  control('direccion', mar.direccion, '°', 0, cambiaMar('direccion'));
  const ponPeso = control('peso', barco.toneladas, 't', 0, (v) => barco.cambiarPeso({ toneladas: v }));
  const ponKG = control('kg', barco.G[1], 'm', 1, (v) => barco.cambiarPeso({ KG: v }));
  $('empujar').addEventListener('click', () => {
    const p = barco.punto([0, 0, 1]), o = barco.punto([0, 0, 0]), d = [p[0] - o[0], p[2] - o[2]], n = Math.hypot(...d) || 1;
    const F = barco.toneladas * 0.9; // kN, de babor a estribor, siempre 6.5 m por encima de G: si pasara por G, no lo haria girar
    barco.aplicarFuerza([F * d[0] / n, 0, F * d[1] / n], [0, barco.G[1] + 6.5, 0], 2);
  });
  $('reiniciar').addEventListener('click', () => { // vuelve al peso inicial; deja el mar como este
    barco.toneladas = CONFIG.barco.toneladas; barco.G = [0, CONFIG.barco.KG, 0]; ponPeso(barco.toneladas); ponKG(barco.G[1]); barco.reiniciar();
  });
  escena.flechas.visible = $('fuerzas').checked;
  $('fuerzas').addEventListener('change', (e) => { escena.flechas.visible = e.target.checked; });

  $('plegar').addEventListener('click', () => { // solo se ve en pantallas pequenas
    const abierto = $('controles').classList.toggle('abierto');
    $('plegar').textContent = abierto ? 'Cerrar' : 'Controles'; $('plegar').setAttribute('aria-expanded', abierto);
  });

  const lado = (v, mas, menos, dec, u) => { const a = Math.abs(v).toFixed(dec); return Number(a) === 0 ? `0 ${u}` : `${a} ${u} ${v > 0 ? mas : menos}`; };
  function leer() {
    const l = barco.lecturas();
    $('escora').textContent = lado(l.escora, 'estribor', 'babor', 1, '°');
    $('asiento').textContent = lado(l.asiento, 'a popa', 'a proa', 2, 'm');
    $('caladoProa').textContent = l.caladoProa.toFixed(2) + ' m'; $('caladoPopa').textContent = l.caladoPopa.toFixed(2) + ' m';
    $('desplaza').textContent = Math.round(l.desplazamiento).toLocaleString('es') + ' t';
  }

  // La fisica avanza a pasos fijos de 1/120 s, sea cual sea la velocidad de la pantalla.
  const PASO = 1 / 120; let antes = performance.now(), pendiente = 0, lectura = 0;
  function cuadro(ahora) {
    const dt = Math.max(0, (ahora - antes) / 1000); antes = ahora;
    if (!ayuda.open) pendiente += Math.min(0.1, dt); // con la ayuda abierta, el barco espera
    if (entrada) moverEntrada(dt); else camara.avanzar(dt);
    while (pendiente >= PASO) { barco.paso(PASO); pendiente -= PASO; }
    ambiente.avanzar();
    escena.dibujar(barco, mar, camara.camara);
    if (ahora - lectura > 150) { lectura = ahora; leer(); }
    requestAnimationFrame(cuadro);
  }
  requestAnimationFrame(cuadro);
  globalThis.simulador = { barco, mar, casco, escena, camara }; // para probar desde la consola (F12)
})();
