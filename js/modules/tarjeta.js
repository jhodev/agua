import { todos, obtener } from '../core/db.js';
import { ruta, mostrar } from '../core/router.js';
import { esc, hoy, nombre, MESES } from '../core/util.js';
import { verCobro } from './cobros.js';
import { formulario } from './socios.js';

let actual, anio = hoy().slice(0, 4);

export function verTarjeta(id) {
  actual = id;
  if (location.hash === '#tarjeta') mostrar();
  else location.hash = 'tarjeta';
}

const casilla = (titulo, texto = '', clase = '') =>
  `<li class="${clase}"><b>${esc(titulo)}</b><span>${esc(texto)}</span></li>`;

ruta('tarjeta', 'Tarjeta', async el => {
  const s = actual && await obtener('Socios', actual);
  if (!s) return el.innerHTML = '<h1>Tarjeta de Control</h1><p>Elige un socio en <a href="#socios">Socios</a>.</p>';
  const pagos = (await todos('Pagos')).filter(p => p.Socio_ID === s.uuid);
  const asis = (await todos('Asistencias')).filter(a => a.Socio_ID === s.uuid);
  const eventos = (await todos('Eventos')).filter(e => String(e.Gestion) === anio)
    .sort((a, b) => String(a.Fecha).localeCompare(String(b.Fecha)));
  const meses = MESES.map((m, i) => {
    const p = pagos.find(x => x.Rubro === 'CONSUMO' && String(x.Gestion) === anio && Number(x.Ref) === i + 1);
    if (p) return casilla(m, 'Pagado ' + String(p.Fecha).slice(0, 10), 'ok');
    const mes = `${anio}-${String(i + 1).padStart(2, '0')}`;
    if (mes < String(s.Fecha_Ingreso).slice(0, 7)) return casilla(m, 'No corresponde');
    return mes < hoy().slice(0, 7) ? casilla(m, 'Debe', 'debe') : casilla(m);
  }).join('');
  const reverso = tipo => {
    const lista = eventos.filter(e => e.Tipo === tipo);
    return Array.from({ length: Math.max(12, lista.length) }, (_, i) => {
      const e = lista[i];
      if (!e) return casilla(i + 1);
      const a = asis.find(x => x.Evento_ID === e.uuid);
      if (!a) return casilla(i + 1, String(e.Fecha).slice(0, 10));
      const pagado = pagos.filter(p => p.Ref === a.uuid).reduce((t, p) => t + Number(p.Monto), 0);
      const clase = a.Estado === 'Asistio' || (Number(a.Multa) && pagado >= Number(a.Multa)) ? 'ok'
        : a.Estado === 'Retraso' ? 'aviso' : 'debe';
      return casilla(i + 1, `${a.Estado} ${String(e.Fecha).slice(0, 10)}`, clase);
    }).join('');
  };
  el.innerHTML = `<h1>Tarjeta de Control</h1>
    <p><strong>Nro. ${esc(s.Nro_Afiliado)}: ${esc(nombre(s))}</strong><br>CI ${esc(s.CI)}. Estado: ${esc(s.Estado)}</p>
    <label>Gestión<input type="number" value="${esc(anio)}"></label>
    <h2>Consumo</h2><ul class="tarjeta">${meses}</ul>
    <h2>Asambleas</h2><ul class="tarjeta">${reverso('ASAMBLEA')}</ul>
    <h2>Trabajos comunitarios</h2><ul class="tarjeta">${reverso('TRABAJO')}</ul>
    ${s.Estado === 'Inactivo' ? '' : '<button class="principal" id="cobrar">Cobrar</button> <button id="reemplazar">Reemplazar titular</button>'}`;
  el.querySelector('input').onchange = e => { anio = e.target.value; mostrar(); };
  const c = el.querySelector('#cobrar');
  if (c) c.onclick = () => verCobro(s.uuid);
  const b = el.querySelector('#reemplazar');
  if (b) b.onclick = () => formulario(el, s);
});
