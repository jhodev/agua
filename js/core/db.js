export const TABLAS = ['Configuracion', 'Gestiones', 'Socios', 'Historial_Reemplazos', 'Eventos', 'Asistencias', 'Pagos', 'Gastos', 'Deudas_Pasadas'];
let conexion;

function abrir() {
  return conexion ||= new Promise((ok, mal) => {
    const r = indexedDB.open('agua', 1);
    r.onupgradeneeded = () => {
      TABLAS.forEach(t => r.result.createObjectStore(t, { keyPath: t === 'Configuracion' ? 'Clave' : 'uuid' }));
      r.result.createObjectStore('cola', { keyPath: 'seq', autoIncrement: true });
      r.result.createObjectStore('meta');
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => mal(r.error);
  });
}

// Ejecuta fn dentro de una transacción; todo se guarda o nada.
async function tx(tablas, modo, fn) {
  const db = await abrir();
  return new Promise((ok, mal) => {
    const t = db.transaction(tablas, modo);
    const r = fn(n => t.objectStore(n));
    t.oncomplete = () => ok(r?.result);
    t.onabort = () => mal(t.error);
  });
}

export const todos = t => tx([t], 'readonly', s => s(t).getAll());
export const obtener = (t, k) => tx([t], 'readonly', s => s(t).get(k));
export const poner = (t, v, k) => tx([t], 'readwrite', s => { s(t).put(v, k); });
export const borrar = (t, k) => tx([t], 'readwrite', s => { s(t).delete(k); });

// Única vía de escritura de los módulos: registro local + cola, juntos.
// cambios: [[tabla, objeto], ...]
export async function registrar(accion, data, cambios = [], uuid = crypto.randomUUID()) {
  await tx([...new Set(['cola', ...cambios.map(c => c[0])])], 'readwrite', s => {
    cambios.forEach(([t, v]) => s(t).put(v));
    s('cola').add({ uuid, accion, data });
  });
  dispatchEvent(new Event('cola'));
  return uuid;
}

// No pisa datos locales si queda algo por enviar.
export function cargarEstado(data) {
  return tx([...TABLAS, 'cola'], 'readwrite', s => {
    const c = s('cola').count();
    c.onsuccess = () => {
      if (c.result) return;
      TABLAS.forEach(t => {
        s(t).clear();
        (data[t] || []).forEach(v => s(t).put(v));
      });
    };
  });
}

// Varias operaciones en una sola transacción: o se guardan todas o ninguna.
export async function registrarLote(ops) {
  await tx([...new Set(['cola', ...ops.flatMap(o => o.cambios.map(c => c[0]))])], 'readwrite', s => {
    ops.forEach(({ uuid, accion, data, cambios }) => {
      cambios.forEach(([t, v]) => s(t).put(v));
      s('cola').add({ uuid, accion, data });
    });
  });
  dispatchEvent(new Event('cola'));
}
