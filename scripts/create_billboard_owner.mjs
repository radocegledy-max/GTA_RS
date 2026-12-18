// Run only when replacing the owner key. The signing key must stay outside
// the repository. Replacing the public key invalidates earlier local signatures.
import { generateKeyPairSync } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const file = resolve(process.argv[2] || '');
const path = relative(root, file);
if (!process.argv[2] || (!path.startsWith('../') && !isAbsolute(path))) {
  throw Error('Specify a new private JSON path outside the repository');
}
const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const json = key => JSON.stringify(key.export({format:'jwk'}), null, 2) + '\n';
writeFileSync(file, json(privateKey), {mode:0o600, flag:'wx'});
writeFileSync(resolve(root,'src/data/billboard-owner.json'), json(publicKey));
