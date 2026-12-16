const { baseConfig, createTsJestTransform } = require('../../jest.config.base');

/** @type {import('@jest/types').Config.InitialOptions} */
const config = {
    ...baseConfig,
    testEnvironment: 'jsdom',
    testPathIgnorePatterns: ['/node_modules/', '/e2e/'],
    collectCoverageFrom: ['./src/**/*.{ts,tsx}'],
    coveragePathIgnorePatterns: [
        '.d.ts',
        '.api.ts',
        'index.ts',
        '/src/app',
        '/src/test',
        '/src/shared/lib',
        '/testUtils/',
    ],
    setupFilesAfterEnv: ['<rootDir>/src/test/setup.ts'],
    globalSetup: '<rootDir>/src/test/globalSetup.ts',
    moduleNameMapper: {
        '^@/(.*)$': '<rootDir>/src/$1',
        // Mirror the tsconfig `next/navigation-original` alias (the client build of
        // next/navigation behind the client-hooks wrapper) for Jest's resolver.
        '^next/navigation-original$': '<rootDir>/node_modules/next/navigation',
        // Mirror the tsconfig `next/navigation-server` alias (the react-server entry of
        // next/navigation used by server-only code). Points at the CJS build because Jest does
        // not transform the ESM re-export under dist/api.
        '^next/navigation-server$':
            '<rootDir>/node_modules/next/dist/client/components/navigation.react-server',
        // Package only exposes a `module` field (no `main`/`exports`), which Jest's
        // Node-style resolver doesn't understand unlike bundlers (webpack/Next.js).
        '^@plausible-analytics/tracker$':
            '<rootDir>/node_modules/@plausible-analytics/tracker/plausible.js',
    },
    transform: {
        '^.+\\.(svg|jpg|jpeg|css|mp4|png|webp)$':
            '<rootDir>/src/test/fileTransform.js',
        ...createTsJestTransform({
            target: 'ES2020',
            allowJs: true,
            jsx: 'react-jsx',
        }),
    },
    // Allow transforming specific ESM deps even under pnpm's nested layout
    // e.g. node_modules/.pnpm/<pkg>@<ver>/node_modules/<pkg>/...
    transformIgnorePatterns: [
        // Transform wagmi-related ESM and gov-ui-kit; avoid downleveling viem/abitype unless needed.
        // htmlparser2 and its dom* / entities helpers are ESM-only deps of gov-ui-kit's sanitize-html.
        // magic-string is an ESM-only dep of @tailwindcss/node (breakpoints.test.ts).
        // @xyflow ships ESM only since 13 (the permissions graph), and so do the d3 modules it imports.
        'node_modules/(?!(?:\\.pnpm/[^/]+/node_modules/)?(@aragon/gov-ui-kit|wagmi|@wagmi|use-sync-external-store|react-merge-refs|@plausible-analytics/tracker|htmlparser2|domhandler|domutils|dom-serializer|domelementtype|entities|magic-string|@xyflow|d3-[^/]*)(/|$))',
    ],
};

module.exports = config;
