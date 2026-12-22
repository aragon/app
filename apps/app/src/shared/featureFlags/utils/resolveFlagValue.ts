import {
    FEATURE_FLAG_BASE_ENVIRONMENTS,
    type FeatureFlagDefinition,
    type FeatureFlagEnvironment,
    type FeatureFlagOverrides,
} from '../featureFlags.api';
import { getEnvironmentValue } from './getEnvironmentValue';

/**
 * Resolves a flag, environment first, then the base environment: local override > CMS (environment) > code
 * (environment) > CMS (base) > code (base) > default. With no overrides it gives the value the code sets for the
 * environment.
 */
export const resolveFlagValue = (
    definition: FeatureFlagDefinition,
    env: FeatureFlagEnvironment,
    overrides: FeatureFlagOverrides = {},
    baseOverrides: FeatureFlagOverrides = {},
): boolean => {
    if (overrides[definition.key] != null) {
        return overrides[definition.key] === true;
    }

    const envValue = getEnvironmentValue(definition.environments, env);
    if (envValue != null) {
        return envValue;
    }

    if (baseOverrides[definition.key] != null) {
        return baseOverrides[definition.key] === true;
    }

    const baseEnv = FEATURE_FLAG_BASE_ENVIRONMENTS[env];
    const baseValue =
        baseEnv != null
            ? getEnvironmentValue(definition.environments, baseEnv)
            : undefined;

    return baseValue ?? definition.defaultValue;
};
