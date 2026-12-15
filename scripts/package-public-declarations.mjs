import { fileURLToPath } from 'node:url';
import { packagePublicDeclarations } from './public-declarations.mjs';

packagePublicDeclarations(fileURLToPath(new URL('../', import.meta.url)));
