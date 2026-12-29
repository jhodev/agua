const rutas = new Map();
let activo = false;

// Un módulo nuevo solo necesita llamar a ruta() y agregarse a app.js y sw.js.
export function ruta(id, titulo, render) {
  rutas.set(id, { titulo, render });
}

export async function mostrar() {
  if (!activo) return;
  const id = rutas.has(location.hash.slice(1)) ? location.hash.slice(1) : rutas.keys().next().value;
  const menu = document.querySelector('#menu');
  menu.hidden = false;
  menu.replaceChildren(...[...rutas].map(([k, r]) => {
    const a = document.createElement('a');
    a.href = '#' + k;
    a.textContent = r.titulo;
    if (k === id) a.setAttribute('aria-current', 'page');
    return a;
  }));
  await rutas.get(id).render(document.querySelector('#vista'));
}

export function arrancar() {
  activo = true;
  addEventListener('hashchange', mostrar);
  mostrar();
}
