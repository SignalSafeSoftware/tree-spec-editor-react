import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { packagePublicDeclarations } from '../scripts/public-declarations.mjs';

const roots = [];
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });
function fixture() {
    const root = mkdtempSync(join(tmpdir(), 'public declarations ')); roots.push(root);
    const files = {
        'package.json': JSON.stringify({ name: 'fixture', type: 'module', types: './dist/index.d.ts', exports: { '.': { types: './dist/index.d.ts' }, './secondary': { types: './dist/secondary.d.mts' } } }),
        'dist/index.d.ts': '/// <reference path="./ambient.d.ts" />\nexport type { Public } from "./nested/public.js";\nexport type { Upper } from "./Z-public.js";\nexport type { Lower } from "./a-public.js";\n',
        'dist/Z-public.d.ts': 'export interface Upper { name: string }',
        'dist/a-public.d.ts': 'export interface Lower { name: string }',
        'dist/index.d.ts.map': 'public declaration map',
        'dist/nested/public.d.ts': 'import type { External } from "external-types"; export interface Public { value: External }',
        'dist/ambient.d.ts': 'export {}; declare global { interface Window { fixtureValue: string } }',
        'dist/secondary.d.mts': 'export interface Secondary { name: string }',
        'dist/private.d.ts': 'export type BrokenPrivateImplementation = JSX.Element;',
        'dist/private.d.ts.map': 'private declaration map',
        'dist/nested/private.d.cts': 'export type OtherPrivateImplementation = Missing;',
        'dist/index.js': 'export const runtime = true;',
        'dist/nested/private.js': 'export const privateRuntime = true;',
        'dist/resource.txt': 'runtime resource',
        'node_modules/external-types/package.json': '{"name":"external-types","type":"module","types":"index.d.ts"}',
        'node_modules/external-types/index.d.ts': 'export interface External { id: string }',
    };
    for (const [file, content] of Object.entries(files)) { mkdirSync(resolve(root, file, '..'), { recursive: true }); writeFileSync(join(root, file), content); }
    symlinkSync(resolve(import.meta.dirname, '../node_modules/typescript'), join(root, 'node_modules/typescript'), 'dir');
    return { root, files };
}

it('orders mixed-case paths by code unit and resolves every entry/reference while preserving public/runtime bytes', () => {
    const { root, files } = fixture();
    const retained = packagePublicDeclarations(root);
    expect(retained).toEqual(['dist/Z-public.d.ts', 'dist/a-public.d.ts', 'dist/ambient.d.ts', 'dist/index.d.ts', 'dist/nested/public.d.ts', 'dist/secondary.d.mts']);
    for (const file of [...retained, 'dist/index.d.ts.map', 'dist/index.js', 'dist/nested/private.js', 'dist/resource.txt']) expect(readFileSync(join(root, file), 'utf8')).toBe(files[file]);
    for (const file of ['dist/private.d.ts', 'dist/private.d.ts.map', 'dist/nested/private.d.cts']) expect(existsSync(join(root, file))).toBe(false);
    expect(readFileSync(join(root, 'node_modules/external-types/index.d.ts'), 'utf8')).toBe(files['node_modules/external-types/index.d.ts']);
    expect(packagePublicDeclarations(root)).toEqual(retained);
});

it('rejects an invalid public graph before deleting any declarations or resources', () => {
    const { root } = fixture();
    writeFileSync(join(root, 'dist/nested/public.d.ts'), 'export interface Public { value: MissingPublicContract }');
    expect(() => packagePublicDeclarations(root)).toThrow();
    expect(existsSync(join(root, 'dist/private.d.ts'))).toBe(true);
    expect(existsSync(join(root, 'dist/private.d.ts.map'))).toBe(true);
});

it('supports a root types entry without an exports map and rejects undeclared public types', () => {
    const { root } = fixture();
    writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'fixture', type: 'module', types: './dist/index.d.ts' }));
    expect(packagePublicDeclarations(root)).toEqual(['dist/Z-public.d.ts', 'dist/a-public.d.ts', 'dist/ambient.d.ts', 'dist/index.d.ts', 'dist/nested/public.d.ts']);
    writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'fixture', exports: { '.': { import: './dist/index.js' } } }));
    expect(() => packagePublicDeclarations(root)).toThrow('Every public entry must declare its types');
});

it('runs the owning build entrypoint against its actual package root', async () => {
    const run = vi.fn();
    vi.doMock('../scripts/public-declarations.mjs', () => ({ packagePublicDeclarations: run }));
    try {
        await import('../scripts/package-public-declarations.mjs');
        expect(run).toHaveBeenCalledWith(resolve(import.meta.dirname, '..') + '/');
    } finally { vi.doUnmock('../scripts/public-declarations.mjs'); }
});
