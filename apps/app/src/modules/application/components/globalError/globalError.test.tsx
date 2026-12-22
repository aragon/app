import { render, screen } from '@testing-library/react';
import { FEATURE_FLAGS_OVERRIDES_COOKIE_NAME } from '@/shared/featureFlags/featureFlags.constants';
import { serializeFeatureFlagOverridesToCookie } from '@/shared/featureFlags/utils/cookieOverrides';
import { monitoringUtils } from '@/shared/utils/monitoringUtils';
import { testLogger } from '@/test/utils';
import { GlobalError, type IGlobalErrorProps } from './globalError';

jest.mock('../tokenPreviewStyles', () => ({
    TokenPreviewStylesLazy: () => <div data-testid="token-preview-styles" />,
}));

describe('<GlobalError /> component', () => {
    const logErrorSpy = jest.spyOn(monitoringUtils, 'logError');

    beforeEach(() => {
        // Suppress "<html> cannot be a child of <div>" error
        testLogger.suppressErrors();
    });

    afterEach(() => {
        logErrorSpy.mockReset();
    });

    const createTestComponent = (props?: Partial<IGlobalErrorProps>) => {
        const completeProps: IGlobalErrorProps = {
            error: new Error(),
            ...props,
        };

        return <GlobalError {...completeProps} />;
    };

    it('renders an error feedback with text, not translation keys', () => {
        render(createTestComponent());
        expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    });

    it('keeps the Sio theme where the code turns its flags on', () => {
        const env = process.env.NEXT_PUBLIC_ENV;
        process.env.NEXT_PUBLIC_ENV = 'preview';
        render(createTestComponent());
        expect(document.documentElement.dataset.theme).toBe('next-v3-sio');
        expect(document.documentElement.dataset.typography).toBe('next-v3-sio');
        expect(screen.getByTestId('token-preview-styles')).toBeInTheDocument();
        process.env.NEXT_PUBLIC_ENV = env;
    });

    it('keeps the current theme where the code leaves the Sio flags off', () => {
        const env = process.env.NEXT_PUBLIC_ENV;
        process.env.NEXT_PUBLIC_ENV = 'production';
        render(createTestComponent());
        expect(document.documentElement.dataset.theme).toBeUndefined();
        expect(document.documentElement.dataset.spacing).toBeUndefined();
        expect(
            screen.queryByTestId('token-preview-styles'),
        ).not.toBeInTheDocument();
        process.env.NEXT_PUBLIC_ENV = env;
    });

    it('keeps the current theme when the environment is unknown', () => {
        const env = process.env.NEXT_PUBLIC_ENV;
        process.env.NEXT_PUBLIC_ENV = 'unknown';
        render(createTestComponent());
        expect(document.documentElement.dataset.theme).toBeUndefined();
        expect(document.documentElement.dataset.typography).toBeUndefined();
        process.env.NEXT_PUBLIC_ENV = env;
    });

    it('ignores the local overrides of the feature flags', () => {
        const env = process.env.NEXT_PUBLIC_ENV;
        process.env.NEXT_PUBLIC_ENV = 'production';
        document.cookie = serializeFeatureFlagOverridesToCookie({
            sioColour: true,
            sioTypography: true,
            sioSpacing: true,
        });
        render(createTestComponent());
        expect(document.documentElement.dataset.theme).toBeUndefined();
        expect(document.documentElement.dataset.typography).toBeUndefined();
        document.cookie = `${FEATURE_FLAGS_OVERRIDES_COOKIE_NAME}=; max-age=0; path=/`;
        process.env.NEXT_PUBLIC_ENV = env;
    });

    it('logs the error to the monitoring service', () => {
        const error = new Error('test-error');
        render(createTestComponent({ error }));
        expect(logErrorSpy).toHaveBeenCalledWith(error);
    });
});
