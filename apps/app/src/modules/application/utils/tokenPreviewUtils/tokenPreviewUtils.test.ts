import fs from 'node:fs';
import path from 'node:path';
import { readSource, sourceRoot } from '@/shared/testUtils/sourceScanTestUtils';
import { spacingStepUtils } from '../spacingStepUtils';
import { tokenPreviewUtils } from './tokenPreviewUtils';

// The kit's generated preview stylesheets: a mode they declare no `[data-<attribute>="<mode>"]` selector for sets an
// attribute no CSS reads, so the page quietly shows Current. The kit ties its own copies of the names in
// scripts/tokens/previewModes.test.mjs.
const previewDir = path.resolve(
    sourceRoot,
    '../node_modules/@aragon/gov-ui-kit/design-system/tokens/preview',
);

const modesOf = (css: string): Record<string, string[]> => {
    const modes: Record<string, string[]> = {};
    for (const [, attribute, mode] of css.matchAll(
        /\[data-([a-z-]+)="([^"]+)"\]/g,
    )) {
        modes[attribute] = [...(modes[attribute] ?? []), mode];
    }
    return modes;
};

const declaredModes = modesOf(
    fs
        .readdirSync(previewDir)
        .filter((name) => name.endsWith('.css'))
        .map((name) => fs.readFileSync(path.join(previewDir, name), 'utf8'))
        .join('\n'),
);

describe('tokenPreview utils', () => {
    const { axes, defaultMode } = tokenPreviewUtils;
    const cookieOf = (mode: string, axis = axes[0]) =>
        `${axis.cookieName}=${mode}`;

    afterEach(() => {
        axes.forEach((axis) => tokenPreviewUtils.applyMode(axis, defaultMode));
    });

    it('names every axis and cookie once', () => {
        expect(new Set(axes.map(({ attribute }) => attribute)).size).toEqual(
            axes.length,
        );
        expect(new Set(axes.map(({ cookieName }) => cookieName)).size).toEqual(
            axes.length,
        );
    });

    describe.each(axes)('$attribute axis', (axis) => {
        const [mode] = axis.modes;

        it('reads a known mode from the cookie source and falls back to the default one', () => {
            const { parseFromCookie } = tokenPreviewUtils;

            expect(
                parseFromCookie(axis, `a=1; ${cookieOf(mode, axis)}; b=2`),
            ).toEqual(mode);
            expect(parseFromCookie(axis, cookieOf('purple', axis))).toEqual(
                defaultMode,
            );
            expect(parseFromCookie(axis, `other=${mode}`)).toEqual(defaultMode);
            expect(parseFromCookie(axis, undefined)).toEqual(defaultMode);
        });

        it('applies a mode to the document root and the cookie, and the default mode removes the attribute', () => {
            const { dataset } = document.documentElement;

            tokenPreviewUtils.applyMode(axis, mode);
            expect(dataset[axis.attribute]).toEqual(mode);
            expect(tokenPreviewUtils.getCurrentMode(axis)).toEqual(mode);
            expect(
                tokenPreviewUtils.parseFromCookie(axis, document.cookie),
            ).toEqual(mode);

            tokenPreviewUtils.applyMode(axis, 'purple');
            expect(dataset[axis.attribute]).toBeUndefined();
            expect(tokenPreviewUtils.getCurrentMode(axis)).toEqual(defaultMode);
            expect(
                tokenPreviewUtils.parseFromCookie(axis, document.cookie),
            ).toEqual(defaultMode);
        });

        it('renders the stored mode on the server only while the debug panel is enabled', () => {
            const cookieSource = cookieOf(mode, axis);
            const isFlagEnabled = () => false;

            expect(
                tokenPreviewUtils.getServerAttributes({
                    isDebugPanelEnabled: true,
                    isFlagEnabled,
                    cookieSource,
                }),
            ).toEqual({ [`data-${axis.attribute}`]: mode });
            expect(
                tokenPreviewUtils.getServerAttributes({
                    isDebugPanelEnabled: false,
                    isFlagEnabled,
                    cookieSource,
                }),
            ).toEqual({});
            expect(
                tokenPreviewUtils.getServerAttributes({
                    isDebugPanelEnabled: true,
                    isFlagEnabled,
                    cookieSource: null,
                }),
            ).toEqual({});
        });

        it('renders the flag mode while the feature flag is enabled, unless the debug panel stored a known mode', () => {
            const isFlagEnabled = (key: string) => key === axis.featureFlag;
            const flagged = { [`data-${axis.attribute}`]: axis.flagMode };

            expect(axis.modes).toContain(axis.flagMode);
            expect(
                tokenPreviewUtils.getServerAttributes({
                    isDebugPanelEnabled: false,
                    isFlagEnabled,
                    cookieSource: cookieOf(defaultMode, axis),
                }),
            ).toEqual(flagged);
            // The panel's "Current" wins over the flag; a mode it no longer offers does not.
            expect(
                tokenPreviewUtils.getServerAttributes({
                    isDebugPanelEnabled: true,
                    isFlagEnabled,
                    cookieSource: cookieOf(defaultMode, axis),
                }),
            ).toEqual({});
            expect(
                tokenPreviewUtils.getServerAttributes({
                    isDebugPanelEnabled: true,
                    isFlagEnabled,
                    cookieSource: cookieOf('purple', axis),
                }),
            ).toEqual(flagged);
        });
    });

    describe('mode names', () => {
        it.each(axes)(
            'names only modes the kit preview declares for the $attribute axis',
            (axis) => {
                const declared = declaredModes[axis.attribute] ?? [];

                expect(declared).toEqual(expect.arrayContaining(axis.modes));
                expect(axis.modes).toContain(axis.flagMode);
                for (const mode of Object.keys(axis.labels ?? {})) {
                    expect([defaultMode, ...axis.modes]).toContain(mode);
                }
            },
        );

        it('names only declared modes in the spacing step utils and the hand-written app selectors', () => {
            expect(declaredModes.spacing).toEqual(
                expect.arrayContaining(spacingStepUtils.previewModes),
            );

            const layoutCss = readSource(
                'modules/application/components/layouts/layoutRoot/layoutRoot.css',
            );
            for (const [attribute, modes] of Object.entries(
                modesOf(layoutCss),
            )) {
                expect(declaredModes[attribute]).toEqual(
                    expect.arrayContaining(modes),
                );
            }
        });
    });
});
