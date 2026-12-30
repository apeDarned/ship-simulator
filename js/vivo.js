// 1) Si algo falla, lo dice en la pantalla. 2) Con "Abrir simulador.cmd", recarga la pagina al cambiar un archivo.
(() => {
  const decir = (texto) => {
    if (document.getElementById('fallo')) return; // el primer error es la causa; los demas suelen ser consecuencia
    const d = document.createElement('div'); d.id = 'fallo'; document.body.append(d);
    d.textContent = 'Algo falló en el programa. Dígale a Claude: «' + texto + '»';
  };
  addEventListener('error', (e) => { if (e.message) decir(`${e.message} (${(e.filename || '').split('/').pop()}, línea ${e.lineno})`); });
  addEventListener('unhandledrejection', (e) => decir(String(e.reason?.stack || e.reason).split('\n').slice(0, 2).join(' ')));
  if (location.hostname !== 'localhost') return;
  let vista = null, nueva = null;
  const mirar = async () => {
    try {
      const r = await fetch('/__marca', { cache: 'no-store' }); if (r.status === 404) return; // otro servidor: nada que vigilar
      const m = await r.text();
      if (vista === null) vista = m;
      // Recarga cuando los archivos llevan un momento quietos, no a mitad de una edicion.
      if (m !== vista) { if (m === nueva) return location.reload(); nueva = m; }
    } catch { /* servidor apagado: se sigue intentando */ }
    setTimeout(mirar, 600);
  };
  mirar();
})();
