import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const command = vi.hoisted(() => vi.fn());
vi.mock('../scripts/public-declarations.mjs', () => ({ packagePublicDeclarations: vi.fn() }));
vi.mock('node:child_process', () => ({ execFileSync: command }));
import { runSmokePackage } from '../scripts/smoke-package-lib.mjs';

const roots = [];
let manifest;
let runtime;
let declarations;
function fixture(pkg = {}) {
    const root = mkdtempSync(join(tmpdir(), 'tree-editor-react-smoke-boundaries-'));
    roots.push(root);
    writeFileSync(
        join(root, 'package.json'),
        JSON.stringify({ name: 'fixture', version: '1.0.0', ...pkg }),
    );
    return root;
}
beforeEach(() => {
    manifest = undefined;
    runtime = undefined;
    declarations = undefined;
    command.mockImplementation((executable, args, options) => {
        if (args[0] === 'pack') {
            roots.push(args.at(-1));
            return '\n fixture.tgz \n';
        }
        if (executable === '/usr/bin/tar' || executable === String.raw`C:\Windows\System32\tar.exe`)
            return 'package/package.json\npackage/README.md\npackage/LICENSE\n';
        if (args[0] === 'install') {
            roots.push(options.cwd);
            manifest = JSON.parse(
                readFileSync(join(options.cwd, 'package.json'), 'utf8'),
            );
        }
        if (args[0]?.endsWith('verify-runtime.mjs'))
            runtime = readFileSync(args[0], 'utf8');
        if (args[0]?.endsWith('typescript/bin/tsc'))
            declarations = readFileSync(
                join(options.cwd, 'consumer.tsx'),
                'utf8',
            );
        return '';
    });
});
afterEach(() => {
    vi.unstubAllGlobals();
    for (const root of roots.splice(0))
        rmSync(root, { recursive: true, force: true });
    command.mockReset();
});

describe('package smoke command boundaries', () => {
    it('supports Windows npm and explicit peer tools while generating root and subpath checks', () => {
        vi.stubGlobal('process', { ...process, platform: 'win32' });
        const root = fixture({
            dependencies: {
                '@signalsafe/tree-spec': '^0.4.7',
                dagre: '^0.8.5',
            },
            peerDependencies: { react: '^19.0.0' },
            devDependencies: {
                react: '19.2.0',
                typescript: '^7.0.2',
                '@types/react': '^19.0.0',
                '@types/react-dom': '^19.0.0',
            },
        });
        mkdirSync(join(root, 'scripts'));
        writeFileSync(join(root, 'tsconfig.build.json'), '{}');
        writeFileSync(
            join(root, 'scripts/fix-node-esm-relative-imports.ts'),
            '',
        );
        runSmokePackage(
            {
                runtimeChecks: [
                    { subpath: '', exports: ['value'] },
                    { subpath: './nested', exports: ['other'] },
                ],
                typecheckSubpaths: ['.', './nested'],
            },
            root,
        );
        expect(command).toHaveBeenCalledWith(
            'npm.cmd',
            [
                'exec',
                '--',
                'tsc',
                '-p',
                join(root, '.smoke-tsconfig.build.json'),
            ],
            { cwd: root, stdio: 'inherit' },
        );
        expect(command).toHaveBeenCalledWith(
            'npm.cmd',
            [
                'exec',
                '--',
                'tsx',
                join(root, 'scripts/fix-node-esm-relative-imports.ts'),
                'dist',
            ],
            { cwd: root, stdio: 'inherit' },
        );
        expect(manifest.dependencies.react).toBe('19.2.0');
        expect(manifest.dependencies['@signalsafe/tree-spec']).toBe('^0.4.7');
        expect(manifest.dependencies.dagre).toBeUndefined();
        expect(manifest.devDependencies).toEqual({
            typescript: '^7.0.2',
            '@types/react': '^19.0.0',
            '@types/react-dom': '^19.0.0',
        });
        expect(runtime).toContain('await import("fixture/nested")');
        expect(runtime).toContain('await import("fixture")');
        expect(declarations).toContain('from "fixture/nested"');
        expect(existsSync(join(root, '.smoke-tsconfig.build.json'))).toBe(
            false,
        );
    });

    it('rejects an invalid unexported shipped declaration with the actual strict compiler', async () => {
        const { execFileSync } = await vi.importActual('node:child_process');
        const compiler = new URL('../node_modules/typescript/bin/tsc', import.meta.url);
        const previous = command.getMockImplementation();
        command.mockImplementation((executable, args, options) => {
            const result = previous(executable, args, options);
            if (args[0] === 'install') {
                const packageRoot = join(options.cwd, 'node_modules/fixture');
                mkdirSync(join(packageRoot, 'dist'), { recursive: true });
                writeFileSync(join(packageRoot, 'package.json'), JSON.stringify({ name: 'fixture', type: 'module', types: './dist/index.d.ts' }));
                writeFileSync(join(packageRoot, 'dist/index.d.ts'), 'export interface PublicContract { value: string }');
                writeFileSync(join(packageRoot, 'dist/unexported.d.ts'), 'export type Broken = JSX.Element;');
            }
            if (args[0]?.endsWith('typescript/bin/tsc')) {
                try {
                    execFileSync(process.execPath, [compiler.pathname, '-p', 'tsconfig.json'], { cwd: options.cwd, encoding: 'utf8', stdio: 'pipe' });
                } catch (error) {
                    throw new Error(error.stdout);
                }
            }
            return result;
        });
        expect(() => runSmokePackage({ typecheckSubpaths: ['.'] }, fixture())).toThrow("Cannot find namespace 'JSX'");
    });

    it('uses declared peers and fallback compiler/type tools when no development overrides exist', () => {
        runSmokePackage(
            { typecheckSubpaths: ['.'] },
            fixture({ peerDependencies: { react: '^19.0.0' } }),
        );
        expect(manifest.dependencies.react).toBe('^19.0.0');
        expect(Object.keys(manifest.devDependencies).sort()).toEqual([
            '@types/react',
            '@types/react-dom',
            'typescript',
        ]);
        expect(manifest.devDependencies.typescript).toBe('^5.4.2');
        expect(manifest.devDependencies['@types/react']).toBe('^18.2.66');
        expect(manifest.devDependencies['@types/react-dom']).toBe('^18.2.22');
        expect(runtime).toBeUndefined();
        expect(declarations).toContain('from "fixture"');
    });

    it('does not add React typing packages to a non-React declaration consumer', () => {
        runSmokePackage({ typecheckSubpaths: ['.'] }, fixture({ devDependencies: { typescript: '7.0.2' } }));
        expect(manifest.devDependencies).toEqual({ typescript: '7.0.2' });
        expect(declarations).toContain('from "fixture"');
        expect(runtime).toBeUndefined();
    });

    it('permits an installation-only smoke contract with no runtime or declaration probes', () => {
        runSmokePackage({}, fixture());
        expect(manifest.devDependencies).toEqual({});
        expect(runtime).toBeUndefined();
        expect(declarations).toBeUndefined();
    });

    it('fails on missing archive output before attempting consumer installation', () => {
        const previous = command.getMockImplementation();
        command.mockImplementation((executable, args, options) => {
            if (args[0] === 'pack') {
                roots.push(args.at(-1));
                return '\n  \n';
            }
            return previous(executable, args, options);
        });
        expect(() => runSmokePackage({}, fixture())).toThrow(
            'npm pack did not return a tarball name',
        );
        expect(manifest).toBeUndefined();
    });

    it('removes standalone compiler configuration when compilation fails', () => {
        const root = fixture();
        writeFileSync(join(root, 'tsconfig.build.json'), '{}');
        command.mockImplementation(() => {
            throw new Error('compiler failure');
        });
        expect(() => runSmokePackage({}, root)).toThrow('compiler failure');
        expect(existsSync(join(root, '.smoke-tsconfig.build.json'))).toBe(
            false,
        );
    });
});
