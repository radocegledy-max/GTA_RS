const key = 'rs-building-heights-v1';
export function readHeights() {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (data && typeof data === 'object' && !Array.isArray(data)) return data;
  } catch { /* The city also runs in browsers without storage. */ }
  return {};
}
export function saveHeight(id, height) {
  const values = readHeights();
  if (height == null) delete values[id];
  else values[id] = height;
  localStorage.setItem(key, JSON.stringify(values));
}
export function applyHeights(models) {
  const values = readHeights();
  for (const b of models) {
    const h = values[b.i];
    if (Number.isFinite(h) && h >= 2.5 && h <= 100) b.h = h;
  }
}
