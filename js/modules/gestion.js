import { todos, registrar } from '../core/db.js';
import { ruta, mostrar } from '../core/router.js';
import { esc, hoy, proteger } from '../core/util.js';

const MONTOS = [['Tarifa', 'Tarifa mensual', 10], ['Multa_Inasistencia', 'Falta a asamblea', 50], ['Multa_Retraso', 'Retraso a asamblea', 2],
  ['Multa_Abandono', 'Abandono de asamblea', 50], ['Multa_Trabajo', 'Falta a trabajo', 100], ['Reconexion', 'Reconexión', 0], ['Inscripcion', 'Inscripción', 0]];
const RECIBO = [['Nombre_Comite', 'Nombre del comité'], ['Comunidad', 'Comunidad'], ['Ancho_Papel', 'Ancho de papel (58mm u 80mm)']];
let anio = hoy().slice(0, 4);

ruta('gestion', 'Configuración', async el => {
  const g = (await todos('Gestiones')).find(x => String(x.Gestion) === anio);
  const conf = Object.fromEntries((await todos('Configuracion')).map(c => [c.Clave, c.Valor]));
  el.innerHTML = `<h1>Configuración</h1>
    <label>Gestión<input id="anio" type="number" value="${esc(anio)}"></label>
    ${g ? '' : '<p class="error">Gestión sin abrir. Revisa los montos y guarda.</p>'}
    <form>${MONTOS.map(([k, t, d]) => `<label>${t} (Bs)<input name="${k}" type="number" min="0" step="0.5" required value="${esc(g?.[k] ?? d)}"></label>`).join('')}
    ${RECIBO.map(([k, t]) => `<label>${t}<input name="${k}" value="${esc(conf[k])}"></label>`).join('')}
    <button class="principal">Guardar</button></form>`;
  el.querySelector('#anio').onchange = e => { anio = e.target.value; mostrar(); };
  const form = el.querySelector('form');
  proteger(form);
  form.onsubmit = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    const id = crypto.randomUUID();
    const datos = { Gestion: anio };
    MONTOS.forEach(([k]) => datos[k] = Number(f[k]));
    delete form.dataset.editando;
    await registrar('gestion', datos, [['Gestiones', { ...datos, uuid: g?.uuid || id }]], id);
    for (const [k] of RECIBO) {
      const c = { Clave: k, Valor: f[k].trim() };
      if (c.Valor !== String(conf[k] ?? '')) await registrar('config', c, [['Configuracion', c]]);
    }
    await mostrar();
    el.insertAdjacentHTML('beforeend', '<p role="status">Guardado</p>');
  };
});
