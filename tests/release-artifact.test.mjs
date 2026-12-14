import { createHash } from 'node:crypto';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ files: new Map(), append: vi.fn() }));
vi.mock('node:fs', () => ({
    readFileSync: (name) => {
        if (!state.files.has(name)) throw new Error(`Missing fixture ${name}`);
        return state.files.get(name);
    },
    appendFileSync: state.append,
}));
const expected = { name: '@signalsafe/tree-spec-editor-react', version: '0.3.9', sha256: createHash('sha256').update('approved artifact').digest('hex') };
const packed = { name: expected.name, version: expected.version, filename: 'signalsafe-tree-spec-editor-react-0.3.9.tgz' };
const run = () => import('../scripts/verify-release-artifact.mjs');
beforeEach(() => {
    vi.resetModules();
    state.files.clear();
    state.append.mockReset();
    vi.stubEnv('RUNNER_TEMP', '/fixture-runner');
    vi.stubEnv('GITHUB_OUTPUT', '/fixture-output');
    vi.stubEnv('GITHUB_REF_NAME', 'v0.3.9');
    state.files.set('release-artifact.json', JSON.stringify(expected));
    state.files.set('/fixture-runner/approved-pack.json', JSON.stringify([packed]));
    state.files.set(packed.filename, Buffer.from('approved artifact'));
});
afterEach(() => vi.unstubAllEnvs());
describe('release artifact authorization', () => {
    it('emits only the exact sealed archive for its corresponding version tag', async () => {
        await run();
        expect(state.append).toHaveBeenCalledExactlyOnceWith('/fixture-output', `archive=${packed.filename}\n`);
    });
    it.each(['name', 'version', 'filename', 'tag', 'bytes', 'runner', 'output'])('refuses mismatched %s before authorizing publication', async (failure) => {
        if (['name', 'version', 'filename'].includes(failure)) state.files.set('/fixture-runner/approved-pack.json', JSON.stringify([{ ...packed, [failure]: 'mismatch' }]));
        if (failure === 'tag') vi.stubEnv('GITHUB_REF_NAME', 'v0.0.0');
        if (failure === 'bytes') state.files.set(packed.filename, Buffer.from('unapproved artifact'));
        if (failure === 'runner') vi.stubEnv('RUNNER_TEMP', '');
        if (failure === 'output') vi.stubEnv('GITHUB_OUTPUT', '');
        await expect(run()).rejects.toThrow();
        expect(state.append).not.toHaveBeenCalled();
    });
});
