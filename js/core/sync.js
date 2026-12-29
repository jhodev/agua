import { todos, borrar, poner, cargarEstado } from './db.js';
import { llamar } from './api.js';

let sesion = null, ocupado = false, fallo = '';

export function iniciarSesion(s) {
  sesion = s;
  document.querySelector('#btn-sync').hidden = false;
  sincronizar();
}

async function pintar() {
  const n = (await todos('cola')).length;
  const pend = n + (n === 1 ? ' pendiente' : ' pendientes');
  document.querySelector('#red').textContent = !navigator.onLine ? 'Offline - ' + pend
    : ocupado ? 'Sincronizando…' : fallo || (n ? pend : 'Sincronizado');
}

export async function sincronizar() {
  if (!sesion || ocupado || !navigator.onLine) return pintar();
  ocupado = true;
  fallo = '';
  await pintar();
  try {
    const cola = await todos('cola');
    for (let i = 0; i < cola.length; i += 20) {
      const lote = cola.slice(i, i + 20);
      const { resultados } = await llamar(sesion.url, sesion.pin, 'sync',
        { operaciones: lote.map(({ uuid, accion, data }) => ({ uuid, accion, data })) });
      for (const op of lote) {
        const r = resultados.find(x => x.uuid === op.uuid);
        if (r?.ok) await borrar('cola', op.seq);
        else await poner('cola', { ...op, error: r?.error || 'Sin respuesta' });
      }
    }
    const { data } = await llamar(sesion.url, sesion.pin, 'estado');
    await cargarEstado(data);
  } catch (e) {
    fallo = 'Sin sincronizar: ' + e.message;
  }
  ocupado = false;
  await pintar();
  dispatchEvent(new Event('sincronizado'));
  if (!fallo && (await todos('cola')).some(o => !o.error)) sincronizar();
}

addEventListener('online', sincronizar);
addEventListener('offline', pintar);
addEventListener('cola', () => sincronizar());
document.querySelector('#btn-sync').onclick = sincronizar;
pintar();
