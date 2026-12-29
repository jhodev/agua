export async function llamar(url, pin, accion, extra = {}) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ pin, accion, ...extra }),
    redirect: 'follow',
    signal: AbortSignal.timeout(90000)
  });
  if (!r.ok) throw new Error('El servidor respondió ' + r.status);
  const json = await r.json();
  if (!json.ok) throw new Error(json.error);
  return json;
}
