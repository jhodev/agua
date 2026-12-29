import { todos } from './db.js';
import { esc, nombre } from './util.js';

export async function imprimirRecibo(socio, pagos) {
  const c = Object.fromEntries((await todos('Configuracion')).map(x => [x.Clave, x.Valor]));
  const ancho = c.Ancho_Papel === '80mm' ? '72mm' : '48mm';
  const p = pagos[0];
  const total = pagos.reduce((t, x) => t + Number(x.Monto), 0);
  let r = document.querySelector('#recibo');
  if (!r) document.body.append(r = Object.assign(document.createElement('div'), { id: 'recibo' }));
  r.style.width = ancho;
  r.innerHTML = `<center><b>${esc(c.Nombre_Comite)}</b><br>${esc(c.Comunidad)}</center><hr>
    Recibo ${esc(p.Recibo)}<br>${esc(p.Fecha)}<br>Afiliado ${esc(socio.Nro_Afiliado)}: ${esc(nombre(socio))}<hr>
    ${pagos.map(x => `<div>${esc(x.Detalle || x.Rubro)}<span>${Number(x.Monto).toFixed(2)}</span></div>`).join('')}<hr>
    <div><b>TOTAL Bs</b><span><b>${total.toFixed(2)}</b></span></div>
    Pago: ${esc(p.Metodo)} ${esc(p.Referencia)}<br><br><br><center>________________<br>Firma / sello</center>`;
  window.print();
}
