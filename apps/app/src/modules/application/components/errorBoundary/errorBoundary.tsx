'use client';

import { usePathname } from 'next/navigation';
import { ErrorFeedback } from '@/shared/components/errorFeedback';
import { useOptionalFeatureFlags } from '@/shared/components/featureFlagsProvider/featureFlagsProvider';
import {
    ErrorBoundaryClass,
    type IErrorBoundaryClassProps,
} from './errorBoundaryClass';

export interface IErrorBoundaryProps
    extends Omit<IErrorBoundaryClassProps, 'pathname'> {
    /**
     * Resets the error state when it changes, on top of a pathname change: e.g. the workspace selection, which lives
     * on the query.
     */
    resetKey?: string;
}

export const ErrorBoundary: React.FC<IErrorBoundaryProps> = (props) => {
    const { fallback, resetKey, ...otherProps } = props;
    const pathname = usePathname();
    const featureFlags = useOptionalFeatureFlags();
    const exploreHref =
        featureFlags?.isEnabled('workspaces') === false ? '/' : '/explore';

    return (
        <ErrorBoundaryClass
            fallback={fallback ?? <ErrorFeedback exploreHref={exploreHref} />}
            pathname={resetKey != null ? `${pathname}#${resetKey}` : pathname}
            {...otherProps}
        />
    );
};
