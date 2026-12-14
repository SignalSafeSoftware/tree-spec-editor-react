import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fixtures = vi.hoisted(() => ({
    readFile: vi.fn(),
    writeFile: vi.fn(),
    closeBrowser: vi.fn(),
    closeServer: vi.fn(),
}));

vi.mock('node:fs/promises', () => ({
    mkdir: vi.fn(),
    readdir: vi.fn(async () => ['z.js', 'a.js'].map((name) => ({
        name,
        isDirectory: () => false,
        isFile: () => true,
    }))),
    readFile: fixtures.readFile,
    writeFile: fixtures.writeFile,
}));
vi.mock('vite', () => ({
    createServer: vi.fn(async () => ({
        listen: vi.fn(),
        httpServer: { address: () => ({ port: 12345 }) },
        close: fixtures.closeServer,
    })),
}));
vi.mock('playwright', () => ({
    chromium: {
        launch: vi.fn(async () => ({
            newPage: vi.fn(async () => ({
                goto: vi.fn(),
                waitForFunction: vi.fn(),
                waitForTimeout: vi.fn(),
                locator: () => ({ evaluate: async () => '<main id="editor-preview"></main>' }),
            })),
            close: fixtures.closeBrowser,
        })),
    },
}));

const originalExitCode = process.exitCode;

beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    fixtures.readFile.mockReset();
});

afterEach(() => {
    process.exitCode = originalExitCode;
    vi.restoreAllMocks();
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
                id = 'node_modules/reactflow/dist/style.css';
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
