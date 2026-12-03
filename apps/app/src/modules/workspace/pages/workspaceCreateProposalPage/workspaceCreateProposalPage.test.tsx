import { notFound } from 'next/navigation-original';
import type { ReactElement } from 'react';
import {
    CreateProposalPage,
    type ICreateProposalPageProps,
} from '@/modules/governance/pages/createProposalPage';
import { Network } from '@/shared/api/daoService';
import { featureFlags } from '@/shared/featureFlags';
import {
    type IWorkspaceGateProps,
    WorkspaceGate,
} from '../../components/workspaceGate';
import {
    type IWorkspaceCreateProposalPageProps,
    WorkspaceCreateProposalPage,
} from './workspaceCreateProposalPage';

jest.mock('next/navigation-original', () => ({
    notFound: jest.fn(() => {
        throw new Error('NEXT_HTTP_ERROR_FALLBACK;404');
    }),
}));

describe('<WorkspaceCreateProposalPage /> component', () => {
    const isEnabledSpy = jest.spyOn(featureFlags, 'isEnabled');
    const notFoundMock = notFound as jest.MockedFunction<typeof notFound>;

    const address = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const pluginAddress = '0x9fc3dc011b461664c835f2527fffb1169b3c213e';
    const accountId = `${Network.ETHEREUM_SEPOLIA}-${address}`;

    beforeEach(() => {
        isEnabledSpy.mockResolvedValue(true);
    });

    afterEach(() => {
        isEnabledSpy.mockReset();
        notFoundMock.mockClear();
    });

    const createTestComponent = async (
        props?: Partial<IWorkspaceCreateProposalPageProps>,
    ) => {
        const completeProps: IWorkspaceCreateProposalPageProps = {
            params: Promise.resolve({
                network: Network.ETHEREUM_SEPOLIA,
                address,
                pluginAddress,
            }),
            searchParams: Promise.resolve({}),
            ...props,
        };

        // The page is an async server component composing other server components, so its element tree is inspected
        // rather than rendered.
        const gate = (await WorkspaceCreateProposalPage(
            completeProps,
        )) as ReactElement<IWorkspaceGateProps>;
        const page = gate.props
            .children as ReactElement<ICreateProposalPageProps>;

        return { gate, page };
    };

    // The page sits under the wizard layout rather than `LayoutWorkspace`, so it renders the gate itself, which
    // resolves the workspace from the URL.
    it('renders the workspace gate', async () => {
        const { gate } = await createTestComponent();

        expect(gate.type).toBe(WorkspaceGate);
    });

    it('renders the DAO proposal page inside the gate for the DAO of the account', async () => {
        const { page } = await createTestComponent();

        expect(page.type).toBe(CreateProposalPage);
        await expect(page.props.params).resolves.toEqual({
            network: Network.ETHEREUM_SEPOLIA,
            addressOrEns: address,
            pluginAddress,
        });
    });

    it('exits to the proposals scoped to the account when the reader cannot create the proposal', async () => {
        const { page } = await createTestComponent();

        expect(page.props.exitPath).toEqual(`/proposals?scope=${accountId}`);
    });

    it('scopes the exit to the checksummed account for a lowercase address on the path', async () => {
        const { page } = await createTestComponent({
            params: Promise.resolve({
                network: Network.ETHEREUM_SEPOLIA,
                address: address.toLowerCase(),
                pluginAddress,
            }),
        });

        expect(page.props.exitPath).toEqual(`/proposals?scope=${accountId}`);
    });

    it('passes the workspace selection of the URL to the DAO proposal page', async () => {
        const { page } = await createTestComponent({
            searchParams: Promise.resolve({
                ws: 'workspace-id',
                scope: accountId,
                returnTo: '/proposals',
            }),
        });

        expect(page.props.workspaceParams).toEqual({
            ws: 'workspace-id',
            scope: accountId,
        });
    });

    it('renders the 404 page when the workspaces flag is disabled', async () => {
        isEnabledSpy.mockResolvedValue(false);

        await expect(createTestComponent()).rejects.toThrow(
            'NEXT_HTTP_ERROR_FALLBACK;404',
        );
        expect(notFoundMock).toHaveBeenCalled();
    });
});
