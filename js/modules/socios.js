import { todos, registrar } from '../core/db.js';
import { ruta, mostrar } from '../core/router.js';
import { esc, hoy, nombre, proteger } from '../core/util.js';
import { verTarjeta } from './tarjeta.js';

export async function formulario(el, saliente) {
  const socios = await todos('Socios');
  const nro = saliente?.Nro_Afiliado ?? Math.max(0, ...socios.map(s => Number(s.Nro_Afiliado))) + 1;
  el.innerHTML = `<h1>${saliente ? 'Reemplazar titular' : 'Nuevo afiliado'}</h1>
    <p>Afiliado Nro. ${esc(nro)}${saliente ? `. Sale: ${esc(nombre(saliente))}` : ''}</p>
    <form><label>Nombres<input name="Nombres" required></label>
    <label>Apellido paterno<input name="Apellido_Paterno"></label>
    <label>Apellido materno<input name="Apellido_Materno"></label>
    <label>CI<input name="CI" required></label>
    <label>Fecha de ingreso<input name="Fecha_Ingreso" type="date" required value="${hoy()}"></label>
    ${saliente ? '<label>Motivo del reemplazo<input name="Motivo" required></label>' : ''}
    <button class="principal">Guardar</button> <button type="button" id="no">Cancelar</button></form>
    <p class="error" role="alert"></p>`;
  const form = el.querySelector('form');
  form.dataset.editando = '1';
  proteger(form);
  el.querySelector('#no').onclick = () => { delete form.dataset.editando; mostrar(); };
  form.onsubmit = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    Object.keys(f).forEach(k => f[k] = f[k].trim());
    const anio = f.Fecha_Ingreso.slice(0, 4);
    if (!(await todos('Gestiones')).some(g => String(g.Gestion) === anio)) {
      return el.querySelector('.error').textContent = `Primero abre la gestión ${anio} en Configuración`;
    }
    form.querySelector('button').disabled = true;
    const uuid = crypto.randomUUID();
    const { Motivo, ...datos } = f;
    const socio = { ...datos, uuid, Nro_Afiliado: nro, Estado: 'Activo', Gestion_Ingreso: anio };
    delete form.dataset.editando;
    if (saliente) {
      await registrar('socio_reemplazo', { ...socio, Motivo, Socio_ID_Saliente: saliente.uuid },
        [['Socios', { ...saliente, Estado: 'Inactivo' }], ['Socios', socio]], uuid);
    } else {
      await registrar('socio_nuevo', socio, [['Socios', socio]], uuid);
    }
    verTarjeta(uuid);
  };
}

ruta('socios', 'Socios', async el => {
  const socios = (await todos('Socios')).filter(s => s.Estado !== 'Inactivo')
    .sort((a, b) => a.Nro_Afiliado - b.Nro_Afiliado);
  el.innerHTML = `<h1>Socios</h1><button class="principal">Nuevo afiliado</button>
    <label>Buscar por número, nombre o CI<input type="search"></label><div></div>`;
  const lista = el.querySelector('div');
  const pintar = q => {
    lista.replaceChildren(...socios.filter(s => `${s.Nro_Afiliado} ${nombre(s)} ${s.CI}`.toLowerCase().includes(q)).map(s => {
      const b = document.createElement('button');
      b.className = 'fila';
      b.textContent = `${s.Nro_Afiliado}. ${nombre(s)} (CI ${s.CI})${s.Estado === 'En Corte' ? ' En Corte' : ''}`;
      b.onclick = () => verTarjeta(s.uuid);
      return b;
    }));
    if (!socios.length) lista.textContent = 'Aún no hay socios. Registra el primero con "Nuevo afiliado".';
  };
  el.querySelector('input').oninput = e => pintar(e.target.value.trim().toLowerCase());
  el.querySelector('button').onclick = () => formulario(el);
  pintar('');
});
