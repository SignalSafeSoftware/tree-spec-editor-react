import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const packageRoot = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
    oxc: { jsx: { runtime: "automatic", development: false } },
    resolve: {
        dedupe: ["react", "react-dom", "react-test-renderer"],
        alias: [
            {
                find: "reactflow/dist/style.css",
                replacement: path.resolve(packageRoot, "tests/support/empty-module.ts"),
            },
            {
                find: "@signalsafe/tree-spec-editor-react",
                replacement: path.resolve(packageRoot, "src/index.ts"),
            },
            {
                find: /^@signalsafe\/tree-spec-editor-react\/(.+)$/,
                replacement: path.resolve(packageRoot, "src") + "/$1",
            },
        ],
    },
    test: {
        environment: "node",
        maxWorkers: 2,
        setupFiles: ["tests/setup.mjs"],
        include: ["tests/**/*.test.{ts,mjs}"],
        coverage: {
            provider: "v8",
            include: ["src/**", "scripts/**", "docs/demo/*.{mjs,jsx}", "vitest.config.ts"],
            exclude: ["src/**/*.d.ts"],
            reporter: ["text", "json-summary", "lcov"],
            reportsDirectory: "coverage",
            thresholds: {
                statements: 100,
                branches: 100,
                functions: 100,
                lines: 100,
                perFile: true,
            },
        },
        server: {
            deps: {
                inline: ["@signalsafe/tree-spec-editor-core", "@signalsafe/tree-spec"],
            },
        },
    },
});
