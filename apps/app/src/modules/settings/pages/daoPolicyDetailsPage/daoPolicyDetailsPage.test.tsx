import { QueryClient } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { type IDaoPolicy, Network } from '@/shared/api/daoService';
import type { DaoRoute } from '@/shared/hooks/useDaoRoute';
import { generateDao } from '@/shared/testUtils';
import { daoUtils } from '@/shared/utils/daoUtils';
import {
    DaoPolicyDetailsPage,
    type IDaoPolicyDetailsPageProps,
} from './daoPolicyDetailsPage';

jest.mock('./daoPolicyDetailsPageClient', () => ({
    DaoPolicyDetailsPageClient: () => <div data-testid="page-client-mock" />,
}));

describe('<DaoPolicyDetailsPage /> component', () => {
    const resolveDaoIdSpy = jest.spyOn(daoUtils, 'resolveDaoId');
    const fetchQuerySpy = jest.spyOn(QueryClient.prototype, 'fetchQuery');

    const network = Network.ETHEREUM_SEPOLIA;
    const address = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
    const policyAddress = '0x1111111111111111111111111111111111111111';
    const workspaceRoute: DaoRoute = {
        kind: 'workspace',
        ws: 'abc',
        scope: 'scope-id',
    };
    const daoSettingsUrl = `/dao/${network}/${address.toLowerCase()}/settings`;
    const workspaceSettingsUrl = `/account/${network}/${address}/settings?ws=abc&scope=scope-id`;

    /**
     * Mocks the DAO read, then the policies read.
     */
    const mockReads = (policies: Partial<IDaoPolicy>[]) =>
        fetchQuerySpy
            .mockResolvedValueOnce(generateDao())
            .mockResolvedValueOnce(policies);

    beforeEach(() => {
        resolveDaoIdSpy.mockResolvedValue('dao-id');
        mockReads([{ address: policyAddress }]);
    });

    afterEach(() => {
        resolveDaoIdSpy.mockReset();
        fetchQuerySpy.mockReset();
    });

    const createTestComponent = async (
        props?: Partial<IDaoPolicyDetailsPageProps>,
    ) => {
        const completeProps: IDaoPolicyDetailsPageProps = {
            params: Promise.resolve({
                network,
                addressOrEns: address.toLowerCase(),
                id: policyAddress,
            }),
            ...props,
        };

        // An async server component: its element is inspected rather than rendered.
        return (await DaoPolicyDetailsPage(completeProps)) as ReactElement<
            Record<string, unknown>
        >;
    };

    it('renders the details of a known policy', async () => {
        const element = await createTestComponent();

        expect(element.props.actionLink).toBeUndefined();
    });

    describe('a failed read', () => {
        beforeEach(() => {
            fetchQuerySpy.mockReset();
            fetchQuerySpy.mockRejectedValue(new Error('read failed'));
        });

        it('links its error back to the settings of the DAO', async () => {
            const element = await createTestComponent();

            expect(element.props.actionLink).toEqual(daoSettingsUrl);
        });

        it('links its error back to the settings of the workspace account inside a workspace', async () => {
            const element = await createTestComponent({
                route: workspaceRoute,
            });

            expect(element.props.actionLink).toEqual(workspaceSettingsUrl);
        });
    });

    describe('an unknown policy', () => {
        beforeEach(() => {
            fetchQuerySpy.mockReset();
            mockReads([
                { address: '0x2222222222222222222222222222222222222222' },
            ]);
        });

        it('links its error back to the settings of the DAO', async () => {
            const element = await createTestComponent();

            expect(element.props.actionLink).toEqual(daoSettingsUrl);
        });

        it('links its error back to the settings of the workspace account inside a workspace', async () => {
            const element = await createTestComponent({
                route: workspaceRoute,
            });

            expect(element.props.actionLink).toEqual(workspaceSettingsUrl);
        });
    });
});
