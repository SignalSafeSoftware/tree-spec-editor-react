import { describe, expect, it } from 'vitest';
import { getImageDependencyInputs } from '../docs/demo/image-dependencies.mjs';

function imageLockfile() {
    return {
        packages: {
            '': {
                dependencies: { renderer: '^1.0.0' },
                peerDependencies: { react: '^18.0.0' },
                devDependencies: { vite: '^8.0.0', playwright: '^1.0.0' },
            },
            'node_modules/renderer': {
                version: '1.0.0',
                integrity: 'renderer-1',
                dependencies: { shared: '^2.0.0' },
                optionalDependencies: { absent: '^1.0.0' },
            },
            'node_modules/renderer/node_modules/shared': {
                version: '2.0.0',
                integrity: 'shared-2',
                peerDependencies: { react: '^18.0.0', optionalPeer: '^1.0.0' },
                peerDependenciesMeta: { optionalPeer: { optional: true } },
            },
            'node_modules/shared': { version: '1.0.0' },
            'node_modules/react': {
                version: '18.3.1',
                integrity: 'react-18',
                peerDependencies: { renderer: '^1.0.0' },
            },
            'node_modules/vite': { version: '8.3.8' },
            'node_modules/playwright': { version: '1.65.1' },
        },
    };
}

describe('documentation image dependency fingerprint', () => {
    it('includes nested renderer dependencies and deduplicates cyclic peers', () => {
        expect(getImageDependencyInputs(imageLockfile())).toEqual([
            { path: 'node_modules/react', version: '18.3.1', integrity: 'react-18' },
            { path: 'node_modules/renderer', version: '1.0.0', integrity: 'renderer-1' },
            { path: 'node_modules/renderer/node_modules/shared', version: '2.0.0', integrity: 'shared-2' },
        ]);
    });

    it('keeps tooling dependency updates and npm bookkeeping from invalidating the image', () => {
        const lockfile = imageLockfile();
        const before = getImageDependencyInputs(lockfile);
        lockfile.packages['node_modules/vite'].version = '8.4.2';
        lockfile.packages['node_modules/playwright'].version = '1.65.2';
        Object.assign(lockfile.packages['node_modules/react'], { dev: false, peer: true });
        lockfile.packages[''].devDependencies = { vite: '8.4.2', playwright: '1.65.2' };
        expect(getImageDependencyInputs(lockfile)).toEqual(before);
    });

    it('invalidates the image when transitive renderer content changes', () => {
        const lockfile = imageLockfile();
        const before = getImageDependencyInputs(lockfile);
        lockfile.packages['node_modules/renderer/node_modules/shared'].integrity = 'new-content';
        expect(getImageDependencyInputs(lockfile)).not.toEqual(before);
    });

    it('resolves hoisted dependencies when a nested copy is removed', () => {
        const lockfile = imageLockfile();
        Reflect.deleteProperty(lockfile.packages, 'node_modules/renderer/node_modules/shared');
        expect(getImageDependencyInputs(lockfile)).toContainEqual({
            path: 'node_modules/shared', version: '1.0.0', integrity: undefined,
        });
    });

    it('fails instead of accepting an incomplete lockfile', () => {
        expect(() => getImageDependencyInputs({ packages: {} })).toThrow('lockfile root package');
        const lockfile = imageLockfile();
        Reflect.deleteProperty(lockfile.packages, 'node_modules/react');
        expect(() => getImageDependencyInputs(lockfile)).toThrow('Missing locked image dependency: react');
        const nestedMissing = imageLockfile();
        Reflect.deleteProperty(nestedMissing.packages, 'node_modules/renderer/node_modules/shared');
        Reflect.deleteProperty(nestedMissing.packages, 'node_modules/shared');
        expect(() => getImageDependencyInputs(nestedMissing)).toThrow('shared from node_modules/renderer');
    });
});
