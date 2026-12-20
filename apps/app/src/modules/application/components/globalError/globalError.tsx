'use client';

import { useEffect } from 'react';
import { tokenPreviewUtils } from '@/modules/application/utils/tokenPreviewUtils';
import { ErrorFeedback } from '@/shared/components/errorFeedback';
import {
    FEATURE_FLAG_BASE_ENVIRONMENTS,
    type FeatureFlagKey,
} from '@/shared/featureFlags/featureFlags.api';
import { FEATURE_FLAG_DEFINITIONS } from '@/shared/featureFlags/featureFlags.constants';
import { getEnvironment } from '@/shared/featureFlags/utils/getEnvironment';
import { getEnvironmentValue } from '@/shared/featureFlags/utils/getEnvironmentValue';
import { monitoringUtils } from '@/shared/utils/monitoringUtils';

export interface IGlobalErrorProps {
    /**
     * Unhandled error thrown by root layout component.
     */
    error: Error;
}

// The root layout failed, so the flags of the CMS and the debug panel's choice cannot be read here: each flag takes the
// value the code gives it for this environment, so the page keeps the theme the environment shows by default.
const isFlagEnabledInCode = (key: FeatureFlagKey): boolean => {
    const definition = FEATURE_FLAG_DEFINITIONS.find(
        (flag) => flag.key === key,
    );
    const environment = getEnvironment();
    const baseEnvironment = FEATURE_FLAG_BASE_ENVIRONMENTS[environment];

    return (
        getEnvironmentValue(definition?.environments, environment) ??
        (baseEnvironment == null
            ? undefined
            : getEnvironmentValue(definition?.environments, baseEnvironment)) ??
        definition?.defaultValue ??
        false
    );
};

export const GlobalError: React.FC<IGlobalErrorProps> = (props) => {
    const { error } = props;

    useEffect(() => {
        monitoringUtils.logError(error);
    }, [error]);

    const tokenPreviewAttributes = tokenPreviewUtils.getServerAttributes({
        isDebugPanelEnabled: false,
        isFlagEnabled: isFlagEnabledInCode,
    });

    return (
        <html lang="en" {...tokenPreviewAttributes}>
            <body>
                <ErrorFeedback />
            </body>
        </html>
    );
};
