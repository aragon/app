import { notFound } from 'next/navigation-original';
import type { ReactElement } from 'react';
import { CreatePolicyPage } from '@/modules/capitalFlow/pages/createPolicyPage';
import { CreateProcessPage } from '@/modules/createDao/pages/createProcessPage';
import {
    CreateProposalPage,
    type ICreateProposalPageProps,
} from '@/modules/governance/pages/createProposalPage';
import { Network } from '@/shared/api/daoService';
import { featureFlags } from '@/shared/featureFlags';
import type { WorkspaceCreateWizard } from '../../components/layoutWizardCreateWorkspace';
import {
    type IWorkspaceGateProps,
    WorkspaceGate,
} from '../../components/workspaceGate';
import {
    type IWorkspaceCreatePageProps,
    WorkspaceCreatePage,
} from './workspaceCreatePage';

jest.mock('next/navigation-original', () => ({
    notFound: jest.fn(() => {
        throw new Error('NEXT_HTTP_ERROR_FALLBACK;404');
    }),
}));

describe('<WorkspaceCreatePage /> component', () => {
    const isEnabledSpy = jest.spyOn(featureFlags, 'isEnabled');
    const notFoundMock = notFound as jest.MockedFunction<typeof notFound>;

    const network = Network.ETHEREUM_SEPOLIA;
    const address = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const pluginAddress = '0x9fc3dc011b461664c835f2527fffb1169b3c213e';
    const accountId = `${network}-${address}`;

    beforeEach(() => {
        isEnabledSpy.mockResolvedValue(true);
    });

    afterEach(() => {
        isEnabledSpy.mockReset();
        notFoundMock.mockClear();
    });

    const createTestComponent = async (
        props?: Partial<IWorkspaceCreatePageProps>,
    ) => {
        const completeProps: IWorkspaceCreatePageProps = {
            wizard: 'proposal',
            params: Promise.resolve({ network, address, pluginAddress }),
            ...props,
        };

        // The page is an async server component composing other server components, so its element tree is inspected
        // rather than rendered.
        const gate = (await WorkspaceCreatePage(
            completeProps,
        )) as ReactElement<IWorkspaceGateProps>;
        const page = gate.props
            .children as ReactElement<ICreateProposalPageProps>;

        return { gate, page };
    };

    // The page sits under the wizard layout rather than `LayoutWorkspace`, so it renders the gate itself, which
    // resolves the workspace from the URL.
    it.each<{ wizard: WorkspaceCreateWizard; Page: unknown }>([
        { wizard: 'proposal', Page: CreateProposalPage },
        { wizard: 'process', Page: CreateProcessPage },
        { wizard: 'policy', Page: CreatePolicyPage },
    ])(
        'renders the DAO $wizard page inside the workspace gate for the DAO of the account',
        async ({ wizard, Page }) => {
            const { gate, page } = await createTestComponent({ wizard });

            expect(gate.type).toBe(WorkspaceGate);
            expect(page.type).toBe(Page);
            await expect(page.props.params).resolves.toEqual({
                network,
                addressOrEns: address,
                pluginAddress,
            });
        },
    );

    it('exits to the proposals scoped to the account when the reader cannot create the proposal', async () => {
        const { page } = await createTestComponent();

        expect(page.props.exitPath).toEqual(`/proposals?scope=${accountId}`);
    });

    it('scopes the exit to the checksummed account for a lowercase address on the path', async () => {
        const { page } = await createTestComponent({
            params: Promise.resolve({
                network,
                address: address.toLowerCase(),
                pluginAddress,
            }),
        });

        expect(page.props.exitPath).toEqual(`/proposals?scope=${accountId}`);
    });

    it('renders the 404 page when the workspaces flag is disabled', async () => {
        isEnabledSpy.mockResolvedValue(false);

        await expect(createTestComponent()).rejects.toThrow(
            'NEXT_HTTP_ERROR_FALLBACK;404',
        );
        expect(notFoundMock).toHaveBeenCalled();
    });
});
