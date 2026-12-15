import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function declarationsIn(directory) {
    return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
        const file = path.join(directory, entry.name);
        if (entry.isDirectory()) return declarationsIn(file);
        return /\.d\.[cm]?ts$/.test(file) ? [file] : [];
    });
}

/** Package the compiler-resolved declaration closure of every declared public entry. */
export function packagePublicDeclarations(packageRoot) {
    const root = fs.realpathSync(packageRoot);
    const distribution = path.join(root, 'dist');
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    const entries = [...new Set([pkg.types, ...Object.values(pkg.exports ?? {}).map(entry => entry.types)])];
    assert.ok(entries.every(entry => typeof entry === 'string'), 'Every public entry must declare its types');
    const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'public-declarations-'));
    try {
        const config = path.join(temporary, 'tsconfig.json');
        fs.writeFileSync(config, JSON.stringify({
            compilerOptions: {
                target: 'ES2022', module: 'NodeNext', moduleResolution: 'NodeNext',
                strict: true, noEmit: true, skipLibCheck: false, exactOptionalPropertyTypes: true,
                types: [],
            },
            files: entries.map(entry => path.resolve(root, entry)),
        }));
        const compiler = path.join(root, 'node_modules/typescript/bin/tsc');
        const compile = args => execFileSync(process.execPath, [compiler, '-p', config, ...args], { cwd: root, encoding: 'utf8', stdio: 'pipe' });
        // Validate the actual public boundary before removing any emitted declarations.
        compile([]);
        const loaded = compile(['--listFilesOnly']).trim().split(/\r?\n/).map(file => fs.realpathSync(file));
        const reachable = new Set(loaded.filter(file => file.startsWith(`${distribution}${path.sep}`)));
        for (const declaration of declarationsIn(distribution)) {
            if (reachable.has(declaration)) continue;
            fs.unlinkSync(declaration);
            const sourceMap = `${declaration}.map`;
            if (fs.existsSync(sourceMap)) fs.unlinkSync(sourceMap);
        }
        // Preserve the previous code-unit ordering in every locale.
        return [...reachable].map(file => path.relative(root, file)).sort((left, right) => Number(left > right) - Number(left < right));
    } finally {
        fs.rmSync(temporary, { recursive: true, force: true });
    }
}
