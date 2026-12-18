import type { FeatureFlagKey } from '@/shared/featureFlags';

export interface ITokenPreviewAxis {
    /**
     * Key of the `data-*` attribute on the document root that selects the value set ("theme" is `data-theme`).
     */
    attribute: string;
    /**
     * Cookie that remembers the previewed mode between visits.
     */
    cookieName: string;
    /**
     * Label of the debug-panel control.
     */
    label: string;
    /**
     * Preview value sets of the axis, as the kit's preview stylesheet names them.
     */
    modes: string[];
    /**
     * Debug-panel labels of the modes whose capitalised value doesn't read well.
     */
    labels?: Record<string, string>;
    /**
     * Feature flag that makes `flagMode` the default mode of the axis: the values every user of the environment gets.
     */
    featureFlag: FeatureFlagKey;
    /**
     * Mode the feature flag makes the default.
     */
    flagMode: string;
}

export interface IGetServerAttributesParams {
    /**
     * Whether the debug panel is enabled: only then is a mode stored by the panel rendered.
     */
    isDebugPanelEnabled: boolean;
    /**
     * Whether a feature flag is enabled.
     */
    isFlagEnabled: (key: FeatureFlagKey) => boolean;
    /**
     * Cookie header (or `document.cookie`) that holds the modes stored by the panel.
     */
    cookieSource?: string | null;
}

/**
 * Preview value sets of the GovKit design tokens, switched from the debug panel. Every axis also has the default mode,
 * which sets no attribute: the current values. A feature flag per axis makes its Sio mode the default of an
 * environment instead.
 */
class TokenPreviewUtils {
    defaultMode = 'today';

    axes: ITokenPreviewAxis[] = [
        {
            attribute: 'theme',
            cookieName: 'aragon.debug.themePreview',
            label: 'Colour theme',
            modes: ['next-v3-sio', 'dark-v3-sio'],
            labels: {
                today: 'Current',
                'next-v3-sio': 'Sio – Light',
                'dark-v3-sio': 'Sio – Dark',
            },
            featureFlag: 'sioColour',
            flagMode: 'next-v3-sio',
        },
        {
            attribute: 'typography',
            cookieName: 'aragon.debug.typographyPreview',
            label: 'Typography',
            modes: ['next-v3-sio'],
            labels: { today: 'Current', 'next-v3-sio': 'Sio' },
            featureFlag: 'sioTypography',
            flagMode: 'next-v3-sio',
        },
        {
            attribute: 'spacing',
            cookieName: 'aragon.debug.spacingPreview',
            label: 'Spacing',
            modes: ['simple-sio-updated'],
            labels: { today: 'Current', 'simple-sio-updated': 'Sio' },
            featureFlag: 'sioSpacing',
            flagMode: 'simple-sio-updated',
        },
    ];

    /**
     * Returns the mode of the axis stored in the cookie header (or `document.cookie`) passed in, the default mode
     * when none or unknown.
     */
    parseFromCookie = (
        axis: ITokenPreviewAxis,
        cookieSource?: string | null,
    ): string => this.toMode(axis, this.readCookie(axis, cookieSource));

    /**
     * Returns the `data-*` attributes the server renders on the document root, per axis: the mode stored by the debug
     * panel while the panel is enabled (its "Current" included), otherwise the flag mode while the axis's feature flag
     * is enabled, otherwise none (the current values). A stored cookie is ignored for every user without the panel.
     */
    getServerAttributes = (
        params: IGetServerAttributesParams,
    ): Record<string, string> => {
        const { isDebugPanelEnabled, isFlagEnabled, cookieSource } = params;

        const attributes = this.axes
            .map((axis) => {
                const stored = isDebugPanelEnabled
                    ? this.readCookie(axis, cookieSource)
                    : undefined;
                const isKnown =
                    stored === this.defaultMode ||
                    axis.modes.includes(stored ?? '');

                if (isKnown) {
                    return [axis, stored as string] as const;
                }

                return [
                    axis,
                    isFlagEnabled(axis.featureFlag)
                        ? axis.flagMode
                        : this.defaultMode,
                ] as const;
            })
            .filter(([, mode]) => mode !== this.defaultMode)
            .map(([axis, mode]) => [`data-${axis.attribute}`, mode]);

        return Object.fromEntries(attributes);
    };

    /**
     * Reads the mode of the axis currently applied on the document root.
     */
    getCurrentMode = (axis: ITokenPreviewAxis): string =>
        this.toMode(axis, document.documentElement.dataset[axis.attribute]);

    /**
     * Applies the mode to the document root and remembers it in the cookie. An unknown mode applies the default one.
     */
    applyMode = (axis: ITokenPreviewAxis, value: unknown) => {
        const mode = this.toMode(axis, value);
        const { dataset } = document.documentElement;

        if (mode === this.defaultMode) {
            delete dataset[axis.attribute];
        } else {
            dataset[axis.attribute] = mode;
        }

        document.cookie = `${axis.cookieName}=${mode}; path=/; max-age=31536000; samesite=lax`;
    };

    private readonly readCookie = (
        axis: ITokenPreviewAxis,
        cookieSource?: string | null,
    ): string | undefined => {
        const prefix = `${axis.cookieName}=`;

        return cookieSource
            ?.split(';')
            .map((item) => item.trim())
            .find((item) => item.startsWith(prefix))
            ?.slice(prefix.length);
    };

    private readonly toMode = (
        axis: ITokenPreviewAxis,
        value: unknown,
    ): string => axis.modes.find((mode) => mode === value) ?? this.defaultMode;
}

export const tokenPreviewUtils = new TokenPreviewUtils();
