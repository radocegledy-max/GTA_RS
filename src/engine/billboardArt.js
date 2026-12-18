// The private signing key lives only in the open owner's session. This protects
// local artwork integrity, not a server account. No file goes to a network API.
import owner from '../data/billboard-owner.json' with {type:'json'};

const curve = {name:'ECDSA', namedCurve:'P-256'};
const algorithm = {name:'ECDSA', hash:'SHA-256'};
const verifier = () => crypto.subtle.importKey('jwk', owner, curve, false, ['verify']);
const message = ({id,art,wasEnabled}) =>
  new TextEncoder().encode(JSON.stringify([id,art,wasEnabled]));

export async function unlock(jwk) {
  const signer = await crypto.subtle.importKey('jwk', jwk, curve, false, ['sign']);
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const proof = await crypto.subtle.sign(algorithm, signer, challenge);
  if (!await crypto.subtle.verify(algorithm, await verifier(), proof, challenge)) {
    throw new Error('Invalid owner');
  }
  return signer;
}

export async function signArtwork(key, id, art, wasEnabled) {
  const record = {id,art,wasEnabled};
  const signature = await crypto.subtle.sign(algorithm, key, message(record));
  return {...record, signature};
}

export async function verifyArtwork(record) {
  if (typeof record?.id !== 'string' || typeof record.wasEnabled !== 'boolean'
    || !/^data:image\/(webp|png|jpeg);base64,/.test(record.art)) return false;
  return crypto.subtle.verify(algorithm, await verifier(), record.signature, message(record));
}

// Request completion alone does not guarantee persistence (e.g. quota exceeded).
export function openArtStore() {
  return new Promise((resolve,reject) => {
    const req = indexedDB.open('rs-billboards', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('art', {keyPath:'id'});
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve((operation, write=false) => new Promise((done,fail) => {
      const tx = req.result.transaction('art', write?'readwrite':'readonly');
      const result = operation(tx.objectStore('art'));
      tx.oncomplete = () => done(result.result);
      tx.onabort = () => fail(tx.error);
    }));
  });
}

// A tour may display verified, saved art but must never initialise or
// upgrade the editor's database. Abort the upgrade if no database exists
// (older browsers have no databases() method, and deletion can race it).
export async function readTourArtwork() {
  const saved = new Map();
  try {
    if (!globalThis.crypto?.subtle || !globalThis.indexedDB) return saved;
    if (indexedDB.databases && !(await indexedDB.databases()).some(db => db.name === 'rs-billboards')) return saved;
    const records = await new Promise((resolve, reject) => {
      const req = indexedDB.open('rs-billboards', 1);
      req.onupgradeneeded = () => req.transaction.abort();
      req.onerror = () => reject(req.error);
      req.onblocked = () => resolve([]);
      req.onsuccess = () => {
        const db = req.result;
        try {
          const tx = db.transaction('art', 'readonly');
          const result = tx.objectStore('art').getAll();
          tx.oncomplete = () => resolve(result.result);
          tx.onabort = () => reject(tx.error);
        } catch (error) {
          reject(error);
        } finally {
          db.close();
        }
      };
    });
    for (const record of records) {
      if (await verifyArtwork(record).catch(() => false)) saved.set(record.id, record.art);
    }
  } catch {
    // Private mode / denied storage: keep ordinary campaign visibility.
  }
  return saved;
}

export function layoutImage(ratio, width, height, cover) {
  const w = Math.round(Math.min(2048, 1536 * ratio));
  const h = Math.round(w / ratio);
  const k = (cover ? Math.max : Math.min)(w/width, h/height);
  return {w,h, x:(w-width*k)/2, y:(h-height*k)/2, iw:width*k, ih:height*k};
}
