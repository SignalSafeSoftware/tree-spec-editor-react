import { readFileSync } from 'node:fs';
import { runSmokePackage } from './smoke-package-lib.mjs';

const typecheckSource = readFileSync(new URL('../tests/consumers/public-root.tsx', import.meta.url), 'utf8');
for (const peer of [
    { react: '18.0.0', reactTypes: '18.3.31', domTypes: '18.3.7' },
    { react: '19.3.1', reactTypes: '19.3.3', domTypes: '19.3.0' },
]) {
    for (const typescript of ['5.9.3', '7.0.2']) {
        console.log(`smoke-package: React ${peer.react}, TypeScript ${typescript}, exact optional types`);
        runSmokePackage({
            typecheckSubpaths: ['.'],
            typecheckSource,
            peerVersions: { react: peer.react, 'react-dom': peer.react },
            typecheckVersions: { typescript, '@types/react': peer.reactTypes, '@types/react-dom': peer.domTypes },
            runtimeChecks: [{ subpath: '.', exports: ['default', 'useTreeSpecEditor', 'OUTCOME_APPEARANCE', 'getOutcomeAppearance'] }],
        });
    }
}
