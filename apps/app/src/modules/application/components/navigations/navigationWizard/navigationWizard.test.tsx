import type * as GovUiKit from '@aragon/gov-ui-kit';
import {
    AddressResolutionProvider,
    addressEntryKey,
    GukModulesProvider,
} from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import * as NextNavigation from 'next/navigation';
import * as wagmi from 'wagmi';
import * as UseConnectWallet from '@/modules/application/hooks/useConnectWallet';
import * as UseWalletConnected from '@/modules/application/hooks/useWalletConnected';
import { Network } from '@/shared/api/daoService';
import * as useDialogContext from '@/shared/components/dialogProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { generateDao, generateDialogContext } from '@/shared/testUtils';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import { ApplicationDialogId } from '../../../constants/applicationDialogId';
import {
    type INavigationWizardProps,
    NavigationWizard,
} from './navigationWizard';

jest.mock('@aragon/gov-ui-kit', () => ({
    ...jest.requireActual<typeof GovUiKit>('@aragon/gov-ui-kit'),
    DaoAvatar: (props: { src: string }) => (
        <div data-src={props.src} data-testid="dao-avatar-mock" />
    ),
    Wallet: (props: { user?: { address: string }; onClick: () => void }) => (
        <button onClick={props.onClick} type="button">
            {props.user ? props.user.address : 'connect-mock'}
        </button>
    ),
}));

jest.mock('next/navigation', () => ({
    useRouter: jest.fn(),
    useSearchParams: jest.fn(),
}));

jest.mock('../../supportChat', () => ({
    SupportChatTrigger: () => <div data-testid="support-chat-trigger-mock" />,
}));

describe('<NavigationWizard /> component', () => {
    const cidToSrcSpy = jest.spyOn(ipfsUtils, 'cidToSrc');
    const useRouterSpy = jest.spyOn(NextNavigation, 'useRouter');
    const useSearchParamsSpy = jest.spyOn(NextNavigation, 'useSearchParams');
    const useDialogContextSpy = jest.spyOn(
        useDialogContext,
        'useDialogContext',
    );
    const useConnectionSpy = jest.spyOn(wagmi, 'useConnection');
    const useWalletConnectedSpy = jest.spyOn(
        UseWalletConnected,
        'useWalletConnected',
    );
    const confirmSpy = jest.spyOn(window, 'confirm');
    const useConnectWalletSpy = jest.spyOn(
        UseConnectWallet,
        'useConnectWallet',
    );

    const setSearchParams = (params?: Record<string, string>) =>
        useSearchParamsSpy.mockReturnValue(
            new URLSearchParams(params) as ReturnType<
                typeof NextNavigation.useSearchParams
            >,
        );

    beforeEach(() => {
        cidToSrcSpy.mockReturnValue('ipfs://avatar-cid');
        useRouterSpy.mockReturnValue({
            push: jest.fn(),
            prefetch: jest.fn(),
        } as unknown as AppRouterInstance);
        setSearchParams();
        useConnectionSpy.mockReturnValue({
            address: '0x123',
        } as unknown as wagmi.UseConnectionReturnType);
        useWalletConnectedSpy.mockReturnValue(true);
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        useConnectWalletSpy.mockReturnValue({ connect: jest.fn() });
        confirmSpy.mockReset();
    });

    afterEach(() => {
        cidToSrcSpy.mockReset();
        useRouterSpy.mockReset();
        useSearchParamsSpy.mockReset();
        useConnectionSpy.mockReset();
        useWalletConnectedSpy.mockReset();
        useDialogContextSpy.mockReset();
        useConnectWalletSpy.mockReset();
        confirmSpy.mockReset();
    });

    const createTestComponent = (props?: Partial<INavigationWizardProps>) => {
        const completeProps: INavigationWizardProps = {
            name: '',
            exitPath: '/',
            ...props,
        };
        return (
            <GukModulesProvider>
                <NavigationWizard {...completeProps} />
            </GukModulesProvider>
        );
    };

    it('exits to the exit path by default', () => {
        render(
            createTestComponent({
                exitPath: '/explore' as INavigationWizardProps['exitPath'],
            }),
        );
        expect(screen.getByRole('link')).toHaveAttribute('href', '/explore');
    });

    it('exits to the page it was opened from when the URL names one', () => {
        setSearchParams({ returnTo: '/workspace/demo/all/proposals' });
        render(createTestComponent());
        expect(screen.getByRole('link')).toHaveAttribute(
            'href',
            '/workspace/demo/all/proposals',
        );
    });

    it.each([
        'https://evil.example',
        '//evil.example',
        '/\\evil.example',
        '/\t/evil.example',
    ])('ignores a return path leaving the app (%s)', (returnTo) => {
        setSearchParams({ returnTo });
        render(createTestComponent());
        expect(screen.getByRole('link')).toHaveAttribute('href', '/');
    });

    it('calls onExit when the close link is clicked', async () => {
        const onExit = jest.fn();
        render(createTestComponent({ onExit }));

        await userEvent.click(screen.getByRole('link'));
        expect(onExit).toHaveBeenCalledTimes(1);
        expect(onExit).toHaveBeenCalledWith(
            expect.objectContaining({ type: 'click' }),
        );
    });

    it('renders the DAO avatar and name when data is fetched', () => {
        const dao = generateDao({
            avatar: 'ipfs://avatar-cid',
            name: 'Test DAO',
        });

        render(createTestComponent({ dao }));

        const daoAvatar = screen.getByTestId('dao-avatar-mock');
        expect(daoAvatar).toBeInTheDocument();
        expect(daoAvatar.getAttribute('data-src')).toEqual(
            ipfsUtils.cidToSrc(dao.avatar),
        );
        expect(screen.getByText('Test DAO')).toBeInTheDocument();
    });

    it('renders the wizard name', () => {
        const name = 'Create A New Test Proposal';
        render(createTestComponent({ name }));
        expect(screen.getByText(name)).toBeInTheDocument();
    });

    it('supports params as wizard name', () => {
        const name: INavigationWizardProps['name'] = [
            'app.wizardParams',
            { key: 'value' },
        ];
        render(createTestComponent({ name }));
        expect(
            screen.getByText('app.wizardParams (key=value)'),
        ).toBeInTheDocument();
    });

    it('renders the user wallet address and opens the user dialog when clicked', async () => {
        const address = '0xUser123';
        const open = jest.fn();
        useConnectionSpy.mockReturnValue({
            address,
        } as unknown as wagmi.UseConnectionReturnType);
        useWalletConnectedSpy.mockReturnValue(true);
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));

        render(createTestComponent());

        const walletButton = screen.getByText(address);
        expect(walletButton).toBeInTheDocument();

        await userEvent.click(walletButton);
        expect(open).toHaveBeenCalledWith(ApplicationDialogId.USER);
    });

    it('renders connect wallet button when user is not connected', async () => {
        const connect = jest.fn();
        useConnectWalletSpy.mockReturnValue({ connect });
        useConnectionSpy.mockReturnValue({
            address: null,
        } as unknown as wagmi.UseConnectionReturnType);
        useWalletConnectedSpy.mockReturnValue(false);

        render(createTestComponent());

        const walletButton = screen.getByText('connect-mock');
        expect(walletButton).toBeInTheDocument();

        await userEvent.click(walletButton);
        expect(connect).toHaveBeenCalledWith();
    });

    it('names an unnamed DAO by the address book, on the network of the DAO', () => {
        const address = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
        const dao = generateDao({
            name: '',
            address,
            network: Network.ETHEREUM_SEPOLIA,
        });
        // Bound to the DAO's network: it only resolves when the widget gets that network.
        const entries = new Map([
            [
                addressEntryKey(
                    address,
                    networkDefinitions[Network.ETHEREUM_SEPOLIA].id,
                ),
                [{ label: 'Treasury', source: 'workspace' as const }],
            ],
        ]);
        render(
            <AddressResolutionProvider entries={entries}>
                {createTestComponent({ dao })}
            </AddressResolutionProvider>,
        );

        expect(screen.getByText('Treasury')).toBeInTheDocument();
    });
});
