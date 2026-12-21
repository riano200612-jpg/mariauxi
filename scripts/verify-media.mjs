import { loadSite } from '../lib/site.mjs';
import { verifyMedia } from '../lib/verify-media.mjs';

const { pages, files } = verifyMedia(process.argv[2] || '_site', loadSite().projects);
console.log('Verificación correcta de ' + files + ' recursos multimedia en ' + pages + ' páginas.');
