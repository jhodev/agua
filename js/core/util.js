export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const hoy = () => new Date().toLocaleDateString('en-CA');
export const nombre = s => [s.Nombres, s.Apellido_Paterno, s.Apellido_Materno].filter(Boolean).join(' ');
export const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
// Evita que una sincronización redibuje un formulario a medio llenar.
export const proteger = form => form.addEventListener('input', () => form.dataset.editando = '1');
