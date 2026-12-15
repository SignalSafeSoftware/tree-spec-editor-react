import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fixtures = vi.hoisted(() => ({
    readFile: vi.fn(),
    readdir: vi.fn(),
    createServer: vi.fn(),
    waitForFunction: vi.fn<(ready: () => unknown) => Promise<void>>(),
    markup: '<main class="docs-preview" id="editor-preview"><div data-id="triage"><svg data-id="investigate"><g data-id="recovery"/><g data-id="END"/></svg></div></main>',
    writeFile: vi.fn(),
    closeBrowser: vi.fn(),
    closeServer: vi.fn(),
}));

vi.mock('node:fs/promises', () => ({
    mkdir: vi.fn(),
    readdir: fixtures.readdir,
    readFile: fixtures.readFile,
    writeFile: fixtures.writeFile,
}));
vi.mock('vite', () => ({
    createServer: fixtures.createServer,
}));
vi.mock('playwright', () => ({
    chromium: {
        launch: vi.fn(async () => ({
            newPage: vi.fn(async () => ({
                goto: vi.fn(),
                waitForFunction: fixtures.waitForFunction,
                waitForTimeout: vi.fn(),
                locator: () => ({
                    evaluate: async (getMarkup: (element: { outerHTML: string }) => string) =>
                        getMarkup({ outerHTML: fixtures.markup }),
                }),
            })),
            close: fixtures.closeBrowser,
        })),
    },
}));

const originalExitCode = process.exitCode;
const originalArguments = process.argv;

function directoryEntry(name: string, kind: 'file' | 'directory' | 'other' = 'file') {
    return { name, isDirectory: () => kind === 'directory', isFile: () => kind === 'file' };
}

function readFixture(path: URL | string) {
    const filename = String(path);
    return filename.endsWith('/package-lock.json')
        ? JSON.stringify({ packages: { '': {} } })
        : filename;
}

async function generateImage() {
    await import('../docs/demo/generate-doc-images.mjs');
    return String(fixtures.writeFile.mock.calls[0][1]);
}

beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    fixtures.readFile.mockReset().mockImplementation(async (path: URL | string) => readFixture(path));
    fixtures.readdir.mockReset().mockResolvedValue(['z.js', 'a.js'].map((name) => directoryEntry(name)));
    fixtures.createServer.mockReset().mockResolvedValue({
        listen: vi.fn(),
        httpServer: { address: () => ({ port: 12345 }) },
        close: fixtures.closeServer,
    });
    process.argv = originalArguments.filter((argument) => argument !== '--check');
});

afterEach(() => {
    process.exitCode = originalExitCode;
    process.argv = originalArguments;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('documentation image generator', () => {
    it('reads inputs concurrently and hashes sorted inputs even when reads finish in reverse order', async () => {
        const pending = new Map<string, (content: string) => void>();
        fixtures.readFile.mockImplementation((path: URL | string) => {
            const filename = String(path);
            if (filename.endsWith('/package-lock.json')) {
                return Promise.resolve(JSON.stringify({ packages: { '': {} } }));
            }
            // Later stylesheet reads use the same fixture bytes after hashing.
            if (pending.has(filename)) {
                return Promise.resolve(filename);
            }
            return new Promise<string>((resolve) => pending.set(filename, resolve));
        });

        const generation = import('../docs/demo/generate-doc-images.mjs');
        await vi.waitFor(() => expect(pending.size).toBe(9));
        const entries = [...pending.entries()];
        for (const [filename, resolve] of entries.toReversed()) {
            resolve(filename);
        }
        await generation;

        const hash = createHash('sha256');
        hash.update('[]\0');
        const inputs = entries.map(([filename]) => {
            let id = filename.slice(filename.indexOf('/docs/') + 1);
            if (filename.includes('/node_modules/')) {
                id = 'node_modules/@xyflow/react/dist/style.css';
            } else if (filename.includes('/dist/')) {
                id = `dist/${filename.split('/dist/')[1]}`;
            }
            return { id, filename };
        }).sort((left, right) => left.id.localeCompare(right.id));
        for (const input of inputs) {
            hash.update(`${input.id}\0${input.filename}\0`);
        }
        expect(fixtures.writeFile).toHaveBeenCalledWith(
            expect.any(URL),
            expect.stringContaining(`data-tree-spec-demo-source-hash="${hash.digest('hex')}"`),
            'utf8',
        );
        expect(fixtures.closeBrowser).toHaveBeenCalledOnce();
        expect(fixtures.closeServer).toHaveBeenCalledOnce();
    });

    it('includes nested JavaScript files while ignoring other files and directory entries', async () => {
        fixtures.readdir.mockImplementation(async (directory: URL) => directory.pathname.endsWith('/nested/')
            ? [directoryEntry('child.js')]
            : [directoryEntry('nested', 'directory'), directoryEntry('ignored.css'), directoryEntry('socket.js', 'other')]);

        await generateImage();

        expect(fixtures.readFile).toHaveBeenCalledWith(expect.objectContaining({ pathname: expect.stringContaining('/dist/nested/child.js') }));
        const readPaths = fixtures.readFile.mock.calls.map(([path]) => String(path));
        expect(readPaths.some((path) => path.endsWith('/ignored.css') || path.endsWith('/socket.js'))).toBe(false);
    });

    it('waits for all expected canvas nodes and extracts the rendered SVG markup', async () => {
        const image = await generateImage();
        const ready = fixtures.waitForFunction.mock.calls[0][0];
        const querySelectorAll = vi.fn(() => ({ length: 0 }));
        const querySelector = vi.fn<() => object | null>(() => null);
        vi.stubGlobal('document', { querySelectorAll, querySelector });
        expect(ready()).toBe(false);
        expect(querySelector).not.toHaveBeenCalled();
        querySelectorAll.mockReturnValue({ length: 4 });
        expect(ready()).toBeNull();
        querySelector.mockReturnValue({});
        expect(ready()).toEqual({});
        expect(image).toContain('<svg xmlns="http://www.w3.org/2000/svg" data-id="investigate">');
    });

    it('accepts a current generated image without writing it again in check mode', async () => {
        const image = await generateImage();
        vi.resetModules();
        fixtures.writeFile.mockClear();
        process.argv.push('--check');
        fixtures.readFile.mockImplementation(async (path: URL | string) => String(path).endsWith('/tree-spec-example-flow.svg') ? image : readFixture(path));

        await import('../docs/demo/generate-doc-images.mjs');

        expect(fixtures.writeFile).not.toHaveBeenCalled();
        expect(process.exitCode).toBe(originalExitCode);
    });

    it.each(['fingerprint', 'structure'] as const)('rejects stale image %s in check mode', async (invalidPart) => {
        const image = await generateImage();
        const staleImage = invalidPart === 'fingerprint'
            ? image.replace('data-tree-spec-demo-source-hash=', 'outdated-source-hash=')
            : image.replace('data-id="END"', 'data-id="missing"');
        vi.resetModules();
        fixtures.writeFile.mockClear();
        process.argv.push('--check');
        fixtures.readFile.mockImplementation(async (path: URL | string) => String(path).endsWith('/tree-spec-example-flow.svg') ? staleImage : readFixture(path));
        const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

        await import('../docs/demo/generate-doc-images.mjs');

        expect(error).toHaveBeenCalledWith(expect.objectContaining({ message: 'docs/tree-spec-example-flow.svg is stale; run npm run docs:images' }));
        expect(process.exitCode).toBe(1);
        expect(fixtures.writeFile).not.toHaveBeenCalled();
        expect(fixtures.closeBrowser).toHaveBeenCalledTimes(2);
        expect(fixtures.closeServer).toHaveBeenCalledTimes(2);
    });

    it.each([undefined, null, 'socket'])('rejects an unavailable HTTP address (%s) before launching a browser', async (address) => {
        fixtures.createServer.mockResolvedValue({
            listen: vi.fn(),
            httpServer: address === undefined ? undefined : { address: () => address },
            close: fixtures.closeServer,
        });
        const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

        await import('../docs/demo/generate-doc-images.mjs');

        expect(error).toHaveBeenCalledWith(expect.objectContaining({ message: 'Vite did not expose a local HTTP address' }));
        expect(process.exitCode).toBe(1);
        expect(fixtures.closeServer).toHaveBeenCalledOnce();
        expect(fixtures.closeBrowser).not.toHaveBeenCalled();
        expect(fixtures.writeFile).not.toHaveBeenCalled();
    });

    it('reports a failed input read, exits unsuccessfully and closes resources without writing an image', async () => {
        const failure = new Error('unreadable fingerprint input');
        const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        fixtures.readFile.mockImplementation(async (path: URL | string) => {
            if (String(path).endsWith('/package-lock.json')) {
                return JSON.stringify({ packages: { '': {} } });
            }
            throw failure;
        });

        await import('../docs/demo/generate-doc-images.mjs');

        expect(error).toHaveBeenCalledExactlyOnceWith(failure);
        expect(process.exitCode).toBe(1);
        expect(fixtures.writeFile).not.toHaveBeenCalled();
        expect(fixtures.closeBrowser).toHaveBeenCalledOnce();
        expect(fixtures.closeServer).toHaveBeenCalledOnce();
    });
});
