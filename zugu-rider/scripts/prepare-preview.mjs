// Demo-only assets. Production builds must replace the demo transport with authenticated API calls.
import {copyFile,mkdir} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
await mkdir(new URL('www/demo/',root),{recursive:true});
await copyFile(new URL('server/pricing.json',root),new URL('www/demo/pricing.json',root));
await copyFile(new URL('server/engine.mjs',root),new URL('www/demo/engine.mjs',root));
