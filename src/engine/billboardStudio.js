import { layoutImage, openArtStore, signArtwork, unlock, verifyArtwork } from './billboardArt.js';

export function createBillboardStudio({panel, canvas, list, selected, select, hit, apply, all}) {
  const ui = id => document.getElementById('bb-' + id);
  const drop = ui('drop'), file = ui('file'), preview = ui('preview');
  const save = ui('save'), reset = ui('reset'), lock = ui('lock'), download = ui('export');
  const fit = ui('fit'), edit = ui('edit'), status = ui('status');
  const place = document.getElementById('ad-btn-place');
  const float = document.createElement('span');
  float.id = 'bb-target-label';
  float.hidden = true;
  document.body.append(float);

  const records = new Map();
  let db, key, revision = 0, current, draft, source, cover = false, busy = false;
  const active = () => panel.classList.contains('ad-mode-admin') && !panel.classList.contains('hidden');
  const notify = (text,error=false) => {
    status.dataset.error = error;
    status.textContent = text;
  };

  const ready = (async () => {
    try {
      if (!crypto.subtle) return;
      db = await openArtStore();
      for (const record of await db(store => store.getAll())) {
        if (await verifyArtwork(record).catch(() => false)) records.set(record.id, record);
      }
    } catch { db = null; }
  })();

  function cancel() {
    revision++;
    source?.close();
    source = null;
    draft = null;
    cover = false;
    notify('');
    clearTarget();
  }

  function sync() {
    const s = selected();
    if (s !== current || !active()) cancel();
    current = s;
    const saved = records.get(s.id);
    place.disabled = active() && !key;
    ui('name').textContent = key ? s.label : 'Prístup vlastníka';
    lock.hidden = edit.hidden = download.hidden = !key;
    file.accept = key ? 'image/png,image/jpeg,image/webp' : '.json,application/json';
    ui('prompt').textContent = key ? 'Pretiahni sem obrázok alebo klikni' : 'Sem pretiahni kľúč alebo ho vyber';
    ui('hint').textContent = key ? 'JPG, PNG, WebP do 16 MB · '+s.w+' × '+s.h+' m' : 'RS-superadmin.json zostáva v zariadení.';
    fit.hidden = !source;
    for (const button of fit.children) button.setAttribute('aria-pressed', (button.dataset.fit==='cover')===cover);
    const art = key && (draft || saved?.art);
    preview.hidden = !art;
    if (art) preview.src = art;
    else preview.removeAttribute('src');
    lock.disabled = drop.disabled = busy;
    save.disabled = busy || !draft;
    reset.disabled = busy || !saved;
    download.disabled = busy || !all().some(s => records.has(s.id));
    if (key && !status.textContent) notify('Obrázok môžeš pustiť aj na názov v zozname alebo priamo na billboard v meste.');
  }

  function draw() {
    const s = selected(), target = document.createElement('canvas');
    const ratio = Math.max(1.2, Math.min(28, Number(s.w)||8)) / Math.max(.6, Math.min(14, Number(s.h)||2));
    const {w,h,x,y,iw,ih} = layoutImage(ratio, source.width, source.height, cover);
    target.width=w;
    target.height=h;
    const ctx = target.getContext('2d');
    ctx.fillStyle = '#141820';
    ctx.fillRect(0,0,w,h);
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(source, x,y,iw,ih);
    draft = target.toDataURL('image/webp', .94);
    notify('Skontroluj náhľad a klikni na Použiť.');
    sync();
  }

  async function load(files) {
    if (!active() || busy || !files.length) return;
    if (files.length!==1) return notify('Vyber práve jeden súbor.',true);
    cancel();
    const version = revision, item = files[0];
    sync();
    await ready;
    if (revision !== version) return;
    if (!db) return notify('Prehliadač potrebuje HTTPS a povolené úložisko stránky.',true);
    if (!key) {
      if (item.size > 4096) return notify('Na odomknutie vyber súkromný kľúč JSON.',true);
      try {
        const owner = await unlock(JSON.parse(await item.text()));
        if (version !== revision) return;
        key = owner;
        sync();
      } catch {
        if (version===revision) notify('Tento kľúč nepatrí k mestu. Vyber RS-superadmin.json.',true);
      }
      return;
    }
    const mime = ['image/png','image/jpeg','image/webp'].includes(item.type);
    if (!mime || item.size>16*1024*1024) return notify('Vyber PNG, JPG alebo WebP do 16 MB.',true);
    try {
      const bitmap = await createImageBitmap(item);
      if (version!==revision || bitmap.width*bitmap.height>50000000) {
        bitmap.close();
        if (version===revision) notify('Obrázok je príliš veľký. Použi najviac 50 megapixelov.',true);
        return;
      }
      source = bitmap;
      draw();
    } catch {
      if (version===revision) notify('Obrázok sa nedá načítať. Skontroluj formát.',true);
    }
  }

  async function commit(remove) {
    if (!active() || !key || busy) return;
    const s = selected(), prev = records.get(s.id), version = revision;
    if (remove ? !prev : !draft) return;
    busy = true;
    sync();
    try {
      const wasEnabled = prev?.wasEnabled ?? !!s.enabled;
      const record = remove ? null : await signArtwork(key, s.id, draft, wasEnabled);
      if (version !== revision) return;
      await db(store => remove ? store.delete(s.id) : store.put(record), true);
      if (remove) records.delete(s.id);
      else records.set(s.id, record);
      const visible = apply(s, remove ? wasEnabled : true);
      if (s===selected()) {
        cancel();
        notify(remove ? 'Pôvodný stav je obnovený.' : visible ? 'Grafika je uložená a zobrazená.' :
          'Grafika je uložená. Termín alebo stav kampane zatiaľ bráni zobrazeniu.');
      }
    } catch { notify('Uloženie zlyhalo. Skontroluj voľné miesto v prehliadači.',true); }
    finally { busy = false; sync(); }
  }

  function clearTarget() {
    panel.querySelector('.bb-target')?.classList.remove('bb-target');
    float.hidden = true;
  }
  function target(e) {
    if (!key) return panel.contains(e.target) ? {element:drop} : null;
    const row = e.target.closest('.ad-slot-item');
    if (row && list.contains(row)) return {id:row.dataset.slot,element:row};
    if (e.target===canvas) {
      const id = hit(e.clientX,e.clientY);
      if (id) return {id};
    } else if (panel.contains(e.target)) return {id:selected().id,element:drop};
    return null;
  }

  for (const type of ['dragover','drop']) document.addEventListener(type, e => {
    if (!active() || !e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    clearTarget();
    if (busy) return;
    const dest = target(e);
    if (type==='dragover') {
      e.dataTransfer.dropEffect = dest ? 'copy':'none';
      if (dest?.element) dest.element.classList.add('bb-target');
      else if (dest) {
        float.textContent=all().find(s => s.id===dest.id)?.label;
        float.style.left=(e.clientX+10)+'px';
        float.style.top=(e.clientY+12)+'px';
        float.hidden=false;
      }
      return;
    }
    if (!dest) return notify(key ? 'Pusť obrázok na billboard alebo na názov plochy.' : 'Najprv odomkni úpravy.',true);
    if (dest.id && dest.id!==selected().id) select(dest.id);
    load([...e.dataTransfer.files]);
  });
  document.addEventListener('dragleave', e => { if (!e.relatedTarget) clearTarget(); });
  drop.onclick = () => file.click();
  file.onchange = () => { const files = [...file.files]; file.value=''; load(files); };
  lock.onclick = () => { key = null; cancel(); sync(); };
  save.onclick = () => commit(false);
  reset.onclick = () => commit(true);
  fit.onclick = e => {
    if (!source || busy || !e.target.dataset.fit) return;
    cover = e.target.dataset.fit==='cover';
    draw();
  };
  download.onclick = () => {
    if (!key || busy) return;
    // Export only placement and artwork, never customer data, invoices or keys.
    const slots = all().filter(s => records.has(s.id)).map(({id,label,x,z,w,h,yOff,rotY,viewX,viewZ,glow,enabled}) =>
      ({id,label,x,z,w,h,yOff,rotY,viewX,viewZ,glow,enabled,mode:'image',imageData:records.get(id).art}));
    const blob = new Blob([JSON.stringify({version:3,slots})], {type:'application/json'});
    const link = document.createElement('a');
    link.href=URL.createObjectURL(blob);
    link.download='RS-billboardy.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href),1000);
  };
  return {ready,sync,get:id => records.get(id)?.art};
}
