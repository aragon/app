import type { FeatureFlagDefinition } from '../featureFlags.api';
import { resolveFlagValue } from './resolveFlagValue';

describe('resolveFlagValue', () => {
    const createDefinition = (
        values?: Partial<FeatureFlagDefinition>,
    ): FeatureFlagDefinition => ({
        key: 'debugPanel',
        name: 'Debug panel',
        description: '',
        defaultValue: false,
        ...values,
    });

    it('returns the default value when nothing else sets the flag', () => {
        expect(resolveFlagValue(createDefinition(), 'staging')).toBe(false);
        expect(
            resolveFlagValue(
                createDefinition({ defaultValue: true }),
                'staging',
            ),
        ).toBe(true);
    });

    it('returns the code value of the environment over the default value', () => {
        const definition = createDefinition({
            defaultValue: true,
            environments: { production: false },
        });
        expect(resolveFlagValue(definition, 'production')).toBe(false);
    });

    it('falls back to the code value of the base environment', () => {
        const definition = createDefinition({
            environments: { production: true },
        });
        expect(resolveFlagValue(definition, 'occ')).toBe(true);
        expect(resolveFlagValue(definition, 'staging')).toBe(false);
    });

    it('ranks the overrides above the code value of the environment', () => {
        const definition = createDefinition({ environments: { occ: true } });
        expect(resolveFlagValue(definition, 'occ', { debugPanel: false })).toBe(
            false,
        );
    });

    it('ranks the base overrides between the environment and the base environment', () => {
        const definition = createDefinition({
            environments: { production: true },
        });
        expect(
            resolveFlagValue(definition, 'occ', {}, { debugPanel: false }),
        ).toBe(false);
        expect(
            resolveFlagValue(
                createDefinition({ environments: { occ: true } }),
                'occ',
                {},
                { debugPanel: false },
            ),
        ).toBe(true);
    });
});
