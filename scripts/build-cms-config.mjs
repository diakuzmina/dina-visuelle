// Розгортає YAML-якорі в cms/config.src.yml і пише public/admin/config.yml,
// який читає Decap CMS (він не розуміє merge-ключі «<<:»).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import YAML from 'yaml';

const src = readFileSync('cms/config.src.yml', 'utf8');
const data = YAML.parse(src, { merge: true, maxAliasCount: -1 });
for (const key of Object.keys(data)) if (key.startsWith('x-')) delete data[key];

mkdirSync('public/admin', { recursive: true });
const header = '# ЗГЕНЕРОВАНО з cms/config.src.yml (npm run cms). Не редагувати вручну.\n';
writeFileSync('public/admin/config.yml', header + YAML.stringify(data, { aliasDuplicateObjects: false, lineWidth: 0 }));
console.log('✓ public/admin/config.yml');
