// Todo lo que se puede ajustar sin tocar el resto del programa. Unidades: metros, toneladas, segundos.
globalThis.CONFIG = {
  metrosPorUnidad: 30,              // escala del terreno: el mapa de 40 unidades mide 1200 m
  fondeadero: { x: 0, z: 60, rumbo: 0 }, // donde flota el barco (rumbo en grados)
  barco: { toneladas: 35000, KG: 10.0 },   // peso total y altura del centro de gravedad sobre la quilla
  mar: { altura: 2, longitud: 160, direccion: 35 }, // olas: altura (m), longitud (m), hacia donde van (grados)
};
