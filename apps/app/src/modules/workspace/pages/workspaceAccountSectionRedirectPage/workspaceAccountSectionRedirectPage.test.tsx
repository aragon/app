import { notFound, redirect } from 'next/navigation-original';
import { Network } from '@/shared/api/daoService';
import { featureFlags } from '@/shared/featureFlags';
import { WorkspaceAccountType } from '../../api/workspaceService';
import { workspaceAccountInfoUtils } from '../../utils/workspaceAccountInfoUtils';
import {
    type IWorkspaceAccountSectionRedirectPageProps,
    WorkspaceAccountSectionRedirectPage,
} from './workspaceAccountSectionRedirectPage';

jest.mock('next/navigation-original', () => ({
    notFound: jest.fn(() => {
        throw new Error('NEXT_HTTP_ERROR_FALLBACK;404');
    }),
    redirect: jest.fn(() => {
        throw new Error('NEXT_REDIRECT');
    }),
}));

describe('<WorkspaceAccountSectionRedirectPage /> component', () => {
    const address = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const scope = `${Network.ETHEREUM_SEPOLIA}-${address}`;

    const notFoundMock = notFound as jest.MockedFunction<typeof notFound>;
    const redirectMock = redirect as jest.MockedFunction<typeof redirect>;
    const isEnabledSpy = jest.spyOn(featureFlags, 'isEnabled');
    const resolveAccountTypeSpy = jest.spyOn(
        workspaceAccountInfoUtils,
        'resolveAccountType',
    );

    beforeEach(() => {
        isEnabledSpy.mockResolvedValue(true);
        resolveAccountTypeSpy.mockResolvedValue(WorkspaceAccountType.DAO);
    });

    afterEach(() => {
        isEnabledSpy.mockReset();
        resolveAccountTypeSpy.mockReset();
        notFoundMock.mockClear();
        redirectMock.mockClear();
    });

    const renderPage = async (
        props?: Partial<IWorkspaceAccountSectionRedirectPageProps>,
    ) => {
        const completeProps: IWorkspaceAccountSectionRedirectPageProps = {
            params: Promise.resolve({
                network: Network.ETHEREUM_SEPOLIA,
                address,
            }),
            searchParams: Promise.resolve({}),
            ...props,
        };

        return await WorkspaceAccountSectionRedirectPage(completeProps);
    };

    it('redirects the account to its overview, scoped to it', async () => {
        await expect(renderPage()).rejects.toThrow('NEXT_REDIRECT');

        expect(redirectMock).toHaveBeenCalledWith(`/overview?scope=${scope}`);
    });

    it('redirects a section of the account to the section scoped to it', async () => {
        await expect(renderPage({ section: 'members' })).rejects.toThrow(
            'NEXT_REDIRECT',
        );

        expect(redirectMock).toHaveBeenCalledWith(`/members?scope=${scope}`);
    });

    it('carries an incoming ws and drops the other parameters', async () => {
        await expect(
            renderPage({
                section: 'proposals',
                searchParams: Promise.resolve({
                    ws: 'abc',
                    scope: 'ethereum-mainnet-0x1',
                    proposals: 'active',
                }),
            }),
        ).rejects.toThrow('NEXT_REDIRECT');

        expect(redirectMock).toHaveBeenCalledWith(
            `/proposals?ws=abc&scope=${scope}`,
        );
    });

    it('scopes to the checksummed address of a lowercase path', async () => {
        await expect(
            renderPage({
                params: Promise.resolve({
                    network: Network.ETHEREUM_SEPOLIA,
                    address: address.toLowerCase(),
                }),
            }),
        ).rejects.toThrow('NEXT_REDIRECT');

        expect(resolveAccountTypeSpy).toHaveBeenCalledWith(
            `${Network.ETHEREUM_SEPOLIA}-${address.toLowerCase()}`,
        );
        expect(redirectMock).toHaveBeenCalledWith(`/overview?scope=${scope}`);
    });

    it('renders the 404 page for an account that does not exist', async () => {
        resolveAccountTypeSpy.mockImplementation(() => notFound());

        await expect(renderPage()).rejects.toThrow(
            'NEXT_HTTP_ERROR_FALLBACK;404',
        );
        expect(redirectMock).not.toHaveBeenCalled();
    });

    it('lets a lookup that cannot place the account fail the route', async () => {
        resolveAccountTypeSpy.mockRejectedValue(
            new Error('the account could not be verified'),
        );

        await expect(renderPage()).rejects.toThrow(
            'the account could not be verified',
        );
        expect(redirectMock).not.toHaveBeenCalled();
    });

    it('renders the 404 page without a lookup when the workspaces feature is disabled', async () => {
        isEnabledSpy.mockResolvedValue(false);

        await expect(renderPage()).rejects.toThrow(
            'NEXT_HTTP_ERROR_FALLBACK;404',
        );
        expect(isEnabledSpy).toHaveBeenCalledWith('workspaces');
        expect(resolveAccountTypeSpy).not.toHaveBeenCalled();
        expect(redirectMock).not.toHaveBeenCalled();
    });
});
