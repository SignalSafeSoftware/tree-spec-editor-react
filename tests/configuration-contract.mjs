import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { test } from 'node:test';
import config from '../vitest.config.ts';

test('the package configuration instruments all authored tools and examples without relaxing per-file thresholds', () => {
    assert.deepEqual(config.oxc, { jsx: { runtime: 'automatic', development: false } });
    assert.deepEqual(config.resolve.dedupe, ['react', 'react-dom', 'react-test-renderer']);
    const [style, root, subpath] = config.resolve.alias;
    assert.equal(style.find, 'reactflow/dist/style.css');
    assert.equal(style.replacement, resolve(import.meta.dirname, 'support/empty-module.ts'));
    assert.equal(root.find, '@signalsafe/tree-spec-editor-react');
    assert.equal(root.replacement, resolve(import.meta.dirname, '../src/index.ts'));
    assert.equal('@signalsafe/tree-spec-editor-react/hooks/useEditorHistory'.replace(subpath.find, subpath.replacement), resolve(import.meta.dirname, '../src/hooks/useEditorHistory'));
    assert.equal(subpath.find.test('@signalsafe/tree-spec/index'), false);
    assert.equal(config.test.environment, 'node');
    assert.equal(config.test.maxWorkers, 2);
    assert.deepEqual(config.test.setupFiles, ['tests/setup.mjs']);
    assert.deepEqual(config.test.include, ['tests/**/*.test.{ts,mjs}']);
    assert.deepEqual(config.test.coverage.include, ['src/**', 'scripts/**', 'docs/demo/*.{mjs,jsx}', 'vitest.config.ts']);
    assert.deepEqual(config.test.coverage.exclude, ['src/**/*.d.ts']);
    assert.deepEqual(config.test.coverage.thresholds, { statements: 100, branches: 100, functions: 100, lines: 100, perFile: true });
    assert.equal(config.test.coverage.provider, 'v8');
    assert.deepEqual(config.test.coverage.reporter, ['text', 'json-summary', 'lcov']);
    assert.equal(config.test.coverage.reportsDirectory, 'coverage');
    assert.deepEqual(config.test.server.deps.inline, ['@signalsafe/tree-spec-editor-core', '@signalsafe/tree-spec']);
});
