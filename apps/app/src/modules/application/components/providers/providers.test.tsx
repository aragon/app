import type * as GovUiKit from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { Translations } from '@/shared/utils/translationsUtils';
import * as analyticsContextSyncModule from '../analyticsContextSync';
import * as connectWalletWatcherModule from '../connectWalletWatcher';
import * as desyncWatcherModule from '../desyncWatcher';
import { type IProvidersProps, Providers } from './providers';

jest.mock('@/shared/components/translationsProvider', () => ({
    TranslationsProvider: (props: {
        translations: Translations;
        children: ReactNode;
    }) => (
        <div
            data-testid="translations-context"
            data-translations={JSON.stringify(props.translations)}
        >
            {props.children}
        </div>
    ),
}));

jest.mock('@/shared/components/dialogProvider', () => ({
    DialogProvider: (props: { children: ReactNode }) => (
        <div data-testid="dialog-provider-mock">{props.children}</div>
    ),
}));

// It reads wagmi, the feature flags and the dialog context, whose providers are mocked out here.
jest.mock('@/modules/addressBook/components/addressBookProvider', () => ({
    AddressBookProvider: (props: { children: ReactNode }) => props.children,
}));

jest.mock('@/shared/components/dialogRoot', () => ({
    DialogRoot: () => <div data-testid="dialog-root-mock" />,
}));

jest.mock('@/shared/components/featureFlagsProvider', () => ({
    FeatureFlagsProvider: (props: { children: ReactNode }) => (
        <div data-testid="feature-flags-provider-mock">{props.children}</div>
    ),
}));

jest.mock('@aragon/gov-ui-kit', () => ({
    ...jest.requireActual<typeof GovUiKit>('@aragon/gov-ui-kit'),
    GukModulesProvider: (props: { children: ReactNode }) => (
        <div data-testid="guk-modules-context">{props.children}</div>
    ),
}));

jest.mock('@tanstack/react-query', () => ({
    ...jest.requireActual<typeof GovUiKit>('@tanstack/react-query'),
    HydrationBoundary: (props: { children: ReactNode }) => (
        <div data-testid="hydration-boundary-test">{props.children}</div>
    ),
}));

describe('<Providers /> component', () => {
    const desyncWatcherSpy = jest.spyOn(desyncWatcherModule, 'DesyncWatcher');
    const connectWalletWatcherSpy = jest.spyOn(
        connectWalletWatcherModule,
        'ConnectWalletWatcher',
    );
    const analyticsContextSyncSpy = jest.spyOn(
        analyticsContextSyncModule,
        'AnalyticsContextSync',
    );

    beforeEach(() => {
        analyticsContextSyncSpy.mockImplementation(() => null);
        desyncWatcherSpy.mockImplementation(() => (
            <div data-testid="desync-watcher-mock" />
        ));
        connectWalletWatcherSpy.mockImplementation(() => (
            <div data-testid="connect-wallet-watcher-mock" />
        ));
    });

    afterEach(() => {
        desyncWatcherSpy.mockReset();
        connectWalletWatcherSpy.mockReset();
        analyticsContextSyncSpy.mockReset();
    });

    const createTestComponent = (props?: Partial<IProvidersProps>) => {
        const completeProps: IProvidersProps = {
            translations: {} as Translations,
            ...props,
        };

        return <Providers {...completeProps} />;
    };

    it('renders the TranslationsContext provider and sets the correct translations', () => {
        const translations = { app: 'test' } as unknown as Translations;
        render(createTestComponent({ translations }));
        const contextElement = screen.getByTestId('translations-context');
        expect(contextElement).toBeInTheDocument();
        expect(contextElement.dataset.translations).toEqual(
            JSON.stringify(translations),
        );
    });

    it('renders the GukModules provider', () => {
        render(createTestComponent());
        expect(screen.getByTestId('guk-modules-context')).toBeInTheDocument();
    });

    it('correctly renders the children property', () => {
        const children = 'test-child';
        render(createTestComponent({ children }));
        expect(screen.getByText(children)).toBeInTheDocument();
    });

    it('renders the DialogProvider provider and DialogRoot component', () => {
        render(createTestComponent());
        expect(screen.getByTestId('dialog-provider-mock')).toBeInTheDocument();
        expect(screen.getByTestId('dialog-root-mock')).toBeInTheDocument();
    });

    it('renders the FeatureFlagsProvider with children', () => {
        render(createTestComponent());
        expect(
            screen.getByTestId('feature-flags-provider-mock'),
        ).toBeInTheDocument();
    });

    it('mounts the desync watcher', () => {
        render(createTestComponent());
        expect(screen.getByTestId('desync-watcher-mock')).toBeInTheDocument();
    });

    it('mounts the connect wallet watcher', () => {
        render(createTestComponent());
        expect(
            screen.getByTestId('connect-wallet-watcher-mock'),
        ).toBeInTheDocument();
    });
});
