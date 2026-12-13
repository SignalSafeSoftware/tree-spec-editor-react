/**
 * @typedef {{
 *   version?: string,
 *   integrity?: string,
 *   dependencies?: Record<string, string>,
 *   peerDependencies?: Record<string, string>,
 *   optionalDependencies?: Record<string, string>,
 *   peerDependenciesMeta?: Record<string, { optional?: boolean }>
 * }} LockedPackage
 */

/** @param {Record<string, LockedPackage>} packages @param {string} parent @param {string} name */
function resolveDependency(packages, parent, name) {
    let directory = parent;
    while (true) {
        const prefix = directory ? directory + "/" : "";
        const candidate = `${prefix}node_modules/${name}`;
        if (Object.hasOwn(packages, candidate)) {
            return candidate;
        }
        if (!directory) {
            return undefined;
        }
        directory = directory.slice(0, Math.max(0, directory.lastIndexOf("/node_modules/")));
    }
}

/**
 * Fingerprint the renderer's locked dependency graph, including its peers.
 * Tooling packages and npm's dev/peer bookkeeping cannot change the image.
 * @param {{ packages: Record<string, LockedPackage> }} lockfile
 */
export function getImageDependencyInputs(lockfile) {
    const packages = lockfile.packages;
    const root = packages[""];
    if (!root) {
        throw new Error("The documentation image requires an npm lockfile root package");
    }
    /** @type {Map<string, { path: string, version?: string, integrity?: string }>} */
    const visited = new Map();

    /** @param {string} parent @param {LockedPackage} entry */
    function visit(parent, entry) {
        const names = new Set([
            ...Object.keys(entry.dependencies ?? {}),
            ...Object.keys(entry.peerDependencies ?? {}),
            ...Object.keys(entry.optionalDependencies ?? {}),
        ]);
        for (const name of [...names].sort((left, right) => left.localeCompare(right))) {
            const path = resolveDependency(packages, parent, name);
            if (!path) {
                if (Object.hasOwn(entry.optionalDependencies ?? {}, name) || entry.peerDependenciesMeta?.[name]?.optional) {
                    continue;
                }
                throw new Error(`Missing locked image dependency: ${name} from ${parent || "root"}`);
            }
            if (visited.has(path)) {
                continue;
            }
            const dependency = packages[path];
            visited.set(path, { path, version: dependency.version, integrity: dependency.integrity });
            visit(path, dependency);
        }
    }

    visit("", root);
    return [...visited.values()].sort((left, right) => left.path.localeCompare(right.path));
}
