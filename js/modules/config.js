import { obtener, poner, todos, borrar, cargarEstado } from '../core/db.js';
import { llamar } from '../core/api.js';
import { iniciarSesion, sincronizar } from '../core/sync.js';
import { ruta, mostrar, arrancar } from '../core/router.js';

const vista = document.querySelector('#vista');

// Se guarda un derivado del PIN, nunca el PIN.
async function derivar(pin, sal) {
  const clave = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: sal, iterations: 200000, hash: 'SHA-256' }, clave, 256);
  return new Uint8Array(bits).join();
}

export async function acceso(configurar = false) {
  const c = await obtener('meta', 'conexion');
  const nuevo = configurar || !c;
  vista.innerHTML = `<h1>${nuevo ? 'Conectar con la hoja' : 'Ingresar'}</h1>
    ${nuevo ? '<label>Dirección de la Web App<input id="url" type="url"></label>' : ''}
    <label>PIN de administrador<input id="pin" type="password" inputmode="numeric" autocomplete="off"></label>
    <button class="principal" id="ok">${nuevo ? 'Conectar' : 'Ingresar'}</button>
    ${nuevo ? '' : '<button id="otra">Cambiar conexión</button>'}
    <p class="error" id="msg" role="alert"></p>`;
  const $ = s => vista.querySelector(s);
  if (nuevo && c) $('#url').value = c.url;
  if (!nuevo) $('#otra').onclick = () => acceso(true);
  $('#ok').onclick = async () => {
    const pin = $('#pin').value.trim();
    const url = nuevo ? $('#url').value.trim() : c.url;
    $('#ok').disabled = true;
    try {
      if (nuevo) {
        if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) throw new Error('La dirección debe terminar en /exec');
        const { data } = await llamar(url, pin, 'estado');
        const sal = crypto.getRandomValues(new Uint8Array(16));
        await cargarEstado(data);
        await poner('meta', { url, sal, hash: await derivar(pin, sal) }, 'conexion');
        navigator.storage?.persist?.();
      } else if (await derivar(pin, c.sal) !== c.hash) {
        throw new Error('PIN incorrecto');
      }
      iniciarSesion({ url, pin });
      arrancar();
    } catch (e) {
      $('#msg').textContent = e.message;
      $('#ok').disabled = false;
    }
  };
}

ruta('inicio', 'Inicio', async el => {
  const socios = (await todos('Socios')).filter(s => s.Estado !== 'Inactivo');
  const errores = (await todos('cola')).filter(o => o.error);
  el.innerHTML = `<h1>Inicio</h1><p>${socios.length} socios registrados</p><ul></ul>`;
  errores.forEach(o => {
    const li = document.createElement('li');
    li.className = 'error';
    li.textContent = `No se pudo enviar (${o.accion}): ${o.error} `;
    const b = document.createElement('button');
    b.textContent = 'Descartar';
    b.onclick = async () => {
      if (b.textContent === 'Descartar') return b.textContent = 'Confirmar descarte';
      await borrar('cola', o.seq);
      await sincronizar();
    };
    li.append(b);
    el.querySelector('ul').append(li);
  });
});

addEventListener('sincronizado', () => {
  if (!document.querySelector('#vista [data-editando]')) mostrar();
});
