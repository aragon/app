import { addressUtils } from '@aragon/gov-ui-kit';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { Network } from '@/shared/api/daoService';
import { generateDao, ReactQueryWrapper } from '@/shared/testUtils';
import {
    type IWorkspace,
    WorkspaceAccountType,
    workspaceService,
} from '../../api/workspaceService';
import type { IWorkspaceAccountAvatarProps } from '../../components/workspaceAccountAvatar';
import { generateWorkspaceAccount } from '../../testUtils';
import type { IWorkspaceUrlParams } from '../../utils/workspaceUrlUtils';
import {
    type IUseWorkspaceAccountBreadcrumbParams,
    useWorkspaceAccountBreadcrumb,
} from './useWorkspaceAccountBreadcrumb';

describe('useWorkspaceAccountBreadcrumb hook', () => {
    const getWorkspaceSpy = jest.spyOn(workspaceService, 'getWorkspace');
    const ensureDefaultWorkspaceSpy = jest.spyOn(
        workspaceService,
        'ensureDefaultWorkspace',
    );

    const network = Network.ETHEREUM_MAINNET;
    const address = '0x9fC3dc011b461664c835F2527fffb1169b3C213e';
    const scope = `${network}-${address}`;
    const dao = generateDao({
        network,
        address: address.toLowerCase(),
        name: 'Indexed name',
        avatar: 'dao-avatar',
    });

    const generateWorkspace = (
        workspace?: Partial<IWorkspace>,
    ): IWorkspace => ({
        id: 'workspace-id',
        name: 'Workspace',
        description: '',
        avatar: null,
        links: [],
        accounts: [],
        targets: [],
        ...workspace,
    });

    const renderBreadcrumbHook = (
        params: IUseWorkspaceAccountBreadcrumbParams,
    ) =>
        renderHook(() => useWorkspaceAccountBreadcrumb(params), {
            wrapper: ReactQueryWrapper,
        });

    const getAvatarProps = (avatar: unknown) =>
        (avatar as ReactElement<IWorkspaceAccountAvatarProps>).props;

    beforeEach(() => {
        getWorkspaceSpy.mockResolvedValue(generateWorkspace());
        ensureDefaultWorkspaceSpy.mockResolvedValue({
            workspace: generateWorkspace({ id: 'default' }),
            isCreated: false,
        });
    });

    afterEach(() => {
        getWorkspaceSpy.mockReset();
        ensureDefaultWorkspaceSpy.mockReset();
    });

    it('returns undefined outside a workspace without reading the registry', () => {
        const { result } = renderBreadcrumbHook({ dao });

        expect(result.current).toBeUndefined();
        expect(getWorkspaceSpy).not.toHaveBeenCalled();
        expect(ensureDefaultWorkspaceSpy).not.toHaveBeenCalled();
    });

    it('returns undefined on a selection scoped to an account', () => {
        const workspaceParams: IWorkspaceUrlParams = { ws: 'abc', scope };
        const { result } = renderBreadcrumbHook({ dao, workspaceParams });

        expect(result.current).toBeUndefined();
        expect(getWorkspaceSpy).not.toHaveBeenCalled();
    });

    it('returns undefined while the DAO loads', () => {
        const { result } = renderBreadcrumbHook({
            workspaceParams: { ws: 'abc' },
        });

        expect(result.current).toBeUndefined();
    });

    it('links to the dashboard of the account, scoping the selector to it and keeping the workspace', () => {
        const { result } = renderBreadcrumbHook({
            dao,
            workspaceParams: { ws: 'abc' },
        });

        expect(result.current?.href).toEqual(
            `/overview?ws=abc&scope=${network}-${address}`,
        );
        expect(ensureDefaultWorkspaceSpy).not.toHaveBeenCalled();
    });

    it('labels the account with the name the workspace gave it', async () => {
        const account = generateWorkspaceAccount({
            id: scope,
            network,
            address,
            metadata: { name: 'Aragon X Treasury', avatar: 'metadata-avatar' },
        });
        getWorkspaceSpy.mockResolvedValue(
            generateWorkspace({ accounts: [account] }),
        );

        const { result } = renderBreadcrumbHook({
            dao,
            workspaceParams: { ws: 'abc' },
        });

        await waitFor(() =>
            expect(result.current?.label).toEqual('Aragon X Treasury'),
        );
        expect(getWorkspaceSpy).toHaveBeenCalledWith({
            urlParams: { id: 'abc' },
        });
        expect(getAvatarProps(result.current?.avatar)).toEqual(
            expect.objectContaining({
                avatar: 'metadata-avatar',
                name: 'Aragon X Treasury',
                type: WorkspaceAccountType.DAO,
            }),
        );
    });

    it('labels the account with the indexed name when the workspace has none for it', async () => {
        getWorkspaceSpy.mockResolvedValue(
            generateWorkspace({
                accounts: [
                    generateWorkspaceAccount({ id: scope, network, address }),
                ],
            }),
        );

        const { result } = renderBreadcrumbHook({
            dao,
            workspaceParams: { ws: 'abc' },
        });

        await waitFor(() => expect(getWorkspaceSpy).toHaveBeenCalled());
        expect(result.current?.label).toEqual('Indexed name');
        expect(getAvatarProps(result.current?.avatar).avatar).toEqual(
            'dao-avatar',
        );
    });

    it('labels the account with the truncated address when it has no name', () => {
        const { result } = renderBreadcrumbHook({
            dao: { ...dao, name: '' },
            workspaceParams: { ws: 'abc' },
        });

        expect(result.current?.label).toEqual(
            addressUtils.truncateAddress(dao.address),
        );
    });

    it('resolves the default workspace when the URL names none, leaving the workspace off the link', async () => {
        const { result } = renderBreadcrumbHook({
            dao,
            workspaceParams: {},
        });

        await waitFor(() =>
            expect(getWorkspaceSpy).toHaveBeenCalledWith({
                urlParams: { id: 'default' },
            }),
        );
        expect(result.current?.href).toEqual(
            `/overview?scope=${network}-${address}`,
        );
    });
});
