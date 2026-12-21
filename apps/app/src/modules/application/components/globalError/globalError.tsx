'use client';

import { useEffect } from 'react';
import { tokenPreviewUtils } from '@/modules/application/utils/tokenPreviewUtils';
import { ErrorFeedback } from '@/shared/components/errorFeedback';
import type { FeatureFlagKey } from '@/shared/featureFlags/featureFlags.api';
import { FEATURE_FLAG_DEFINITIONS } from '@/shared/featureFlags/featureFlags.constants';
import { getEnvironment } from '@/shared/featureFlags/utils/getEnvironment';
import { resolveFlagValue } from '@/shared/featureFlags/utils/resolveFlagValue';
import { monitoringUtils } from '@/shared/utils/monitoringUtils';
import { TokenPreviewStylesLazy } from '../tokenPreviewStyles';

export interface IGlobalErrorProps {
    /**
     * Unhandled error thrown by root layout component.
     */
    error: Error;
}

// The root layout failed, so the flags of the CMS and the debug panel's choice cannot be read here: each flag takes the
// value the code gives it for this environment, so the page keeps the theme the environment shows by default. The
// feature flags service is not imported, as it reads `next/headers` and the CMS.
const isFlagEnabledInCode = (key: FeatureFlagKey): boolean => {
    const definition = FEATURE_FLAG_DEFINITIONS.find(
        (flag) => flag.key === key,
    );

    return definition == null
        ? false
        : resolveFlagValue(definition, getEnvironment());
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
                {Object.keys(tokenPreviewAttributes).length > 0 && (
                    <TokenPreviewStylesLazy />
                )}
                <ErrorFeedback />
            </body>
        </html>
    );
};
