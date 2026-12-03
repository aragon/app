import { Network } from '@/shared/api/daoService';
import {
    type IWorkspace,
    WorkspaceAccountType,
} from '../../api/workspaceService';
import { workspaceFormUtils } from './workspaceFormUtils';

describe('workspaceFormUtils', () => {
    const address = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';

    const buildWorkspace = (workspace?: Partial<IWorkspace>): IWorkspace => ({
        id: 'demo',
        name: 'Demo',
        description: 'A demo workspace',
        avatar: null,
        links: [{ name: 'Website', url: 'https://aragon.org' }],
        accounts: [
            {
                id: `${Network.ETHEREUM_SEPOLIA}-${address}`,
                type: WorkspaceAccountType.DAO,
                address,
                network: Network.ETHEREUM_SEPOLIA,
            },
        ],
        targets: [{ address, network: Network.CITREA_MAINNET }],
        ...workspace,
    });

    describe('buildFormValues', () => {
        it('maps the stored workspace to the details form values', () => {
            expect(
                workspaceFormUtils.buildFormValues(buildWorkspace()),
            ).toEqual({
                name: 'Demo',
                description: 'A demo workspace',
                avatar: undefined,
                resources: [{ name: 'Website', url: 'https://aragon.org' }],
            });
        });

        it('maps a stored avatar to a preview URL carrying no file', () => {
            const values = workspaceFormUtils.buildFormValues(
                buildWorkspace({ avatar: 'ipfs://workspace-cid' }),
            );

            expect(values.avatar).toEqual({
                url: expect.stringContaining('/ipfs/workspace-cid'),
            });
        });
    });
});
