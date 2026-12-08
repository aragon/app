import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { notFound } from 'next/navigation-original';
import { DaoProcessDetailsPage } from '@/modules/settings/pages/daoProcessDetailsPage/daoProcessDetailsPage';
import { Network } from '@/shared/api/daoService';
import { featureFlags } from '@/shared/featureFlags';
import { WorkspaceAccountType } from '../../api/workspaceService';
import { workspaceAccountInfoUtils } from '../../utils/workspaceAccountInfoUtils';
import {
    type IWorkspaceProcessDetailsPageProps,
    WorkspaceProcessDetailsPage,
} from './workspaceProcessDetailsPage';

jest.mock('next/navigation-original', () => ({
    notFound: jest.fn(() => {
        throw new Error('NEXT_HTTP_ERROR_FALLBACK;404');
    }),
}));

jest.mock(
    '@/modules/settings/pages/daoProcessDetailsPage/daoProcessDetailsPage',
    () => ({
        DaoProcessDetailsPage: jest.fn(() => (
            <div data-testid="legacy-page-mock" />
        )),
    }),
);

describe('<WorkspaceProcessDetailsPage /> component', () => {
    const address = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const network = Network.ETHEREUM_SEPOLIA;
    const slug = 'multisig';

    const notFoundMock = notFound as jest.MockedFunction<typeof notFound>;
    const isEnabledSpy = jest.spyOn(featureFlags, 'isEnabled');
    const resolveAccountTypeSpy = jest.spyOn(
        workspaceAccountInfoUtils,
        'resolveAccountType',
    );
    const legacyPageMock = DaoProcessDetailsPage as jest.Mock;

    beforeEach(() => {
        isEnabledSpy.mockResolvedValue(true);
        resolveAccountTypeSpy.mockResolvedValue(WorkspaceAccountType.DAO);
    });

    afterEach(() => {
        isEnabledSpy.mockReset();
        resolveAccountTypeSpy.mockReset();
        notFoundMock.mockClear();
        legacyPageMock.mockClear();
    });

    const createTestComponent = async (
        props?: Partial<IWorkspaceProcessDetailsPageProps>,
    ) => {
        const completeProps: IWorkspaceProcessDetailsPageProps = {
            params: Promise.resolve({ network, address, slug }),
            ...props,
        };
        const Component = await WorkspaceProcessDetailsPage(completeProps);

        return <GukModulesProvider>{Component}</GukModulesProvider>;
    };

    it('renders the DAO page of a DAO account, with the account as DAO route parameters', async () => {
        render(await createTestComponent());

        expect(isEnabledSpy).toHaveBeenCalledWith('workspaces');
        expect(resolveAccountTypeSpy).toHaveBeenCalledWith(
            `${network}-${address}`,
        );
        expect(screen.getByTestId('legacy-page-mock')).toBeInTheDocument();

        const pageProps = legacyPageMock.mock.calls.at(-1)?.[0] as
            | { params: Promise<unknown> }
            | undefined;

        await expect(pageProps?.params).resolves.toEqual({
            network,
            addressOrEns: address,
            slug,
        });
    });

    it('hands the DAO page the workspace route of the URL', async () => {
        const scope = `${network}-${address}`;
        render(
            await createTestComponent({
                searchParams: Promise.resolve({ ws: 'abc', scope }),
            }),
        );

        expect(legacyPageMock).toHaveBeenCalledWith(
            expect.objectContaining({
                route: { kind: 'workspace', ws: 'abc', scope },
            }),
            undefined,
        );
    });

    it('hands the DAO page a workspace route without selection when the URL carries none', async () => {
        render(await createTestComponent());

        expect(legacyPageMock).toHaveBeenCalledWith(
            expect.objectContaining({ route: { kind: 'workspace' } }),
            undefined,
        );
    });

    it('renders the 404 page for a Safe account, which has no processes', async () => {
        resolveAccountTypeSpy.mockResolvedValue(WorkspaceAccountType.SAFE);

        await expect(createTestComponent()).rejects.toThrow(
            'NEXT_HTTP_ERROR_FALLBACK;404',
        );
        expect(legacyPageMock).not.toHaveBeenCalled();
    });

    it('renders the 404 page when the workspaces feature is disabled', async () => {
        isEnabledSpy.mockResolvedValue(false);

        await expect(createTestComponent()).rejects.toThrow(
            'NEXT_HTTP_ERROR_FALLBACK;404',
        );
        expect(notFoundMock).toHaveBeenCalled();
        expect(resolveAccountTypeSpy).not.toHaveBeenCalled();
        expect(legacyPageMock).not.toHaveBeenCalled();
    });
});
