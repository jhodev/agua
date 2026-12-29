import { todos, obtener, registrar, registrarLote } from '../core/db.js';
import { ruta, mostrar } from '../core/router.js';
import { esc, hoy, nombre, proteger, MESES } from '../core/util.js';
import { imprimirRecibo } from '../core/printer.js';

let actual, anio = hoy().slice(0, 4);

export function verCobro(id) {
  actual = id;
  if (location.hash === '#cobros') mostrar();
  else location.hash = 'cobros';
}

async function pendientes(s) {
  const gestiones = await todos('Gestiones');
  const g = gestiones.find(x => String(x.Gestion) === anio);
  const pagos = (await todos('Pagos')).filter(p => p.Socio_ID === s.uuid);
  const eventos = await todos('Eventos');
  const actualAnio = hoy().slice(0, 4);
  const pagado = ref => pagos.filter(p => p.Ref === ref).reduce((t, p) => t + Number(p.Monto), 0);
  const items = [];
  const agregar = (Rubro, Detalle, Monto, Ref = '', Gestion = actualAnio) => {
    if (Monto > 0.001) items.push({ Rubro, Detalle, Monto: Math.round(Monto * 100) / 100, Ref, Gestion });
  };
  if (g) MESES.forEach((m, i) => {
    if (`${anio}-${String(i + 1).padStart(2, '0')}` < String(s.Fecha_Ingreso).slice(0, 7)) return;
    if (pagos.some(p => p.Rubro === 'CONSUMO' && String(p.Gestion) === anio && Number(p.Ref) === i + 1)) return;
    agregar('CONSUMO', `Consumo ${m} ${anio}`, Number(g.Tarifa), i + 1, anio);
  });
  (await todos('Asistencias')).filter(a => a.Socio_ID === s.uuid).forEach(a => {
    const e = eventos.find(x => x.uuid === a.Evento_ID);
    if (!e) return;
    const tipo = e.Tipo === 'TRABAJO' ? 'TRABAJO' : 'ASAMBLEA';
    agregar('MULTA_' + tipo, `Multa ${tipo.toLowerCase()} ${String(e.Fecha).slice(0, 10)}`, Number(a.Multa) - pagado(a.uuid), a.uuid);
  });
  (await todos('Deudas_Pasadas')).filter(d => d.Socio_ID === s.uuid).forEach(d =>
    agregar('DEUDA_PASADA', `Deuda ${d.Gestion_Origen}: ${d.Concepto}`, Number(d.Monto) - pagado(d.uuid), d.uuid));
  const hoyG = gestiones.find(x => String(x.Gestion) === actualAnio);
  if (s.Estado === 'En Corte') agregar('RECONEXION', 'Reconexión', Number(hoyG?.Reconexion));
  const ing = gestiones.find(x => String(x.Gestion) === String(s.Gestion_Ingreso));
  if (!pagos.some(p => p.Rubro === 'AFILIACION')) agregar('AFILIACION', 'Inscripción', Number(ing?.Inscripcion));
  return { items, pagos, sinGestion: !g };
}

ruta('cobros', 'Cobros', async el => {
  const s = actual && await obtener('Socios', actual);
  if (!s || s.Estado === 'Inactivo') {
    const socios = (await todos('Socios')).filter(x => x.Estado !== 'Inactivo').sort((a, b) => a.Nro_Afiliado - b.Nro_Afiliado);
    el.innerHTML = '<h1>Cobros</h1><label>Buscar por número, nombre o CI<input type="search"></label><div></div>';
    const pintar = q => el.querySelector('div').replaceChildren(...socios
      .filter(x => `${x.Nro_Afiliado} ${nombre(x)} ${x.CI}`.toLowerCase().includes(q)).map(x => {
        const b = Object.assign(document.createElement('button'), { className: 'fila', textContent: `${x.Nro_Afiliado}. ${nombre(x)}` });
        b.onclick = () => verCobro(x.uuid);
        return b;
      }));
    el.querySelector('input').oninput = e => pintar(e.target.value.trim().toLowerCase());
    return pintar('');
  }
  const { items, pagos, sinGestion } = await pendientes(s);
  const recibos = Object.values(Object.groupBy(pagos, p => p.Recibo)).sort((a, b) => b[0].Recibo - a[0].Recibo);
  el.innerHTML = `<h1>Cobrar</h1><p><strong>Nro. ${esc(s.Nro_Afiliado)}: ${esc(nombre(s))}</strong> (${esc(s.Estado)})</p>
    <button id="otro">Otro socio</button> ${s.Estado === 'Activo' ? '<button id="corte">Marcar en corte</button>' : ''}
    <label>Gestión del consumo<input id="anio" type="number" value="${esc(anio)}"></label>
    ${sinGestion ? '<p class="error">Abre esta gestión en Configuración para cobrar consumo.</p>' : ''}
    <form><button type="button" id="todo">Marcar todos los meses</button>
    ${items.map((x, i) => `<div class="item"><label><input type="checkbox" value="${i}"> ${esc(x.Detalle)}</label>
      <input type="number" aria-label="Monto" min="0.5" step="0.5" max="${x.Monto}" value="${x.Monto}" ${x.Rubro === 'DEUDA_PASADA' ? '' : 'readonly'}></div>`).join('') || '<p>No tiene nada pendiente.</p>'}
    <label>Método<select name="Metodo" required><option value="">Elegir</option><option>Efectivo</option><option>QR</option></select></label>
    <label>Referencia QR (opcional)<input name="Referencia"></label>
    <p>Total: <strong id="total">0.00</strong> Bs</p><button class="principal" id="cobrar" disabled>Cobrar</button></form>
    <h2>Recibos</h2><div id="previos"></div>`;
  const form = el.querySelector('form');
  const marcados = () => [...form.querySelectorAll('[type=checkbox]:checked')].map(c =>
    ({ ...items[c.value], Monto: Number(c.closest('.item').querySelector('[type=number]').value) }));
  const sumar = () => {
    const m = marcados();
    el.querySelector('#total').textContent = m.reduce((t, x) => t + x.Monto, 0).toFixed(2);
    el.querySelector('#cobrar').disabled = !m.length;
  };
  proteger(form);
  form.addEventListener('input', sumar);
  el.querySelector('#todo').onclick = () => {
    form.querySelectorAll('[type=checkbox]').forEach(c => { if (items[c.value].Rubro === 'CONSUMO') c.checked = true; });
    form.dataset.editando = '1';
    sumar();
  };
  el.querySelector('#anio').onchange = e => { delete form.dataset.editando; anio = e.target.value; mostrar(); };
  el.querySelector('#otro').onclick = () => { delete form.dataset.editando; actual = null; mostrar(); };
  const corte = el.querySelector('#corte');
  if (corte) corte.onclick = async () => {
    if (corte.textContent !== 'Confirmar corte') return corte.textContent = 'Confirmar corte';
    delete form.dataset.editando;
    await registrar('socio_estado', { Socio_ID: s.uuid, Estado: 'En Corte' }, [['Socios', { ...s, Estado: 'En Corte' }]]);
    mostrar();
  };
  recibos.forEach(r => {
    const b = Object.assign(document.createElement('button'), { className: 'fila',
      textContent: `Reimprimir ${r[0].Recibo} (${String(r[0].Fecha).slice(0, 10)})` });
    b.onclick = () => imprimirRecibo(s, r);
    el.querySelector('#previos').append(b);
  });
  form.onsubmit = async e => {
    e.preventDefault();
    el.querySelector('#cobrar').disabled = true;
    const f = Object.fromEntries(new FormData(form));
    const nro = Math.max(0, ...(await todos('Pagos')).map(p => Number(p.Recibo) || 0)) + 1;
    const Fecha = `${hoy()} ${new Date().toTimeString().slice(0, 5)}`;
    const lista = marcados().map(x => ({ ...x, ...f, uuid: crypto.randomUUID(), Socio_ID: s.uuid, Recibo: String(nro).padStart(6, '0'), Fecha }));
    await registrarLote(lista.map(p => ({ uuid: p.uuid, accion: 'pago', data: p,
      cambios: [['Pagos', p], ...(p.Rubro === 'RECONEXION' ? [['Socios', { ...s, Estado: 'Activo' }]] : [])] })));
    el.innerHTML = `<div data-editando><h1>Cobro guardado</h1><p>Recibo ${lista[0].Recibo}</p>
      <button class="principal" id="imp">Imprimir recibo</button> <button id="fin">Terminar</button></div>`;
    el.querySelector('#imp').onclick = () => imprimirRecibo(s, lista);
    el.querySelector('#fin').onclick = mostrar;
  };
});
