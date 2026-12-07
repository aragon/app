import { addressUtils } from '@aragon/gov-ui-kit';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { Network } from '@/shared/api/daoService';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import { generateDao, ReactQueryWrapper } from '@/shared/testUtils';
import { AddressBookWrapper } from '@/shared/testUtils/addressBookTestUtils';
import {
    type IWorkspace,
    WorkspaceAccountType,
    workspaceService,
} from '../../api/workspaceService';
import type { IWorkspaceAccountAvatarProps } from '../../components/workspaceAccountAvatar';
import { generateWorkspaceAccount } from '../../testUtils';
import type { IWorkspaceUrlParams } from '../../utils/workspaceUrlUtils';
import { CurrentWorkspaceIdContext } from '../useCurrentWorkspaceId';
import {
    type IUseWorkspaceAccountBreadcrumbParams,
    useWorkspaceAccountBreadcrumb,
} from './useWorkspaceAccountBreadcrumb';

describe('useWorkspaceAccountBreadcrumb hook', () => {
    const getWorkspaceSpy = jest.spyOn(workspaceService, 'getWorkspace');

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

    // The hook reads the route of the page: a workspace route with the given selection, the DAO route without one;
    // `names` is what the address book holds.
    const renderBreadcrumbHook = (
        params: IUseWorkspaceAccountBreadcrumbParams,
        workspaceParams?: IWorkspaceUrlParams,
        workspaceId: string | null = 'abc',
        names: Record<string, string> = {},
    ) => {
        const route: DaoRoute =
            workspaceParams == null
                ? { kind: 'dao' }
                : { kind: 'workspace', ...workspaceParams };

        return renderHook(() => useWorkspaceAccountBreadcrumb(params), {
            wrapper: ({ children }: { children?: ReactNode }) => (
                <ReactQueryWrapper>
                    <AddressBookWrapper names={names}>
                        <DaoRouteContext.Provider value={route}>
                            <CurrentWorkspaceIdContext.Provider
                                value={workspaceId}
                            >
                                {children}
                            </CurrentWorkspaceIdContext.Provider>
                        </DaoRouteContext.Provider>
                    </AddressBookWrapper>
                </ReactQueryWrapper>
            ),
        });
    };

    const getAvatarProps = (avatar: unknown) =>
        (avatar as ReactElement<IWorkspaceAccountAvatarProps>).props;

    beforeEach(() => {
        getWorkspaceSpy.mockResolvedValue(generateWorkspace());
    });

    afterEach(() => {
        getWorkspaceSpy.mockReset();
    });

    it('returns undefined outside a workspace without reading the registry', () => {
        const { result } = renderBreadcrumbHook({ dao }, undefined, null);

        expect(result.current).toBeUndefined();
        expect(getWorkspaceSpy).not.toHaveBeenCalled();
    });

    it('returns undefined on a selection scoped to an account', () => {
        const workspaceParams: IWorkspaceUrlParams = { ws: 'abc', scope };
        const { result } = renderBreadcrumbHook({ dao }, workspaceParams);

        expect(result.current).toBeUndefined();
        expect(getWorkspaceSpy).not.toHaveBeenCalled();
    });

    it('returns undefined while the DAO loads', () => {
        const { result } = renderBreadcrumbHook({}, { ws: 'abc' });

        expect(result.current).toBeUndefined();
    });

    it('links to the dashboard of the account, scoping the selector to it and keeping the workspace', () => {
        const { result } = renderBreadcrumbHook({ dao }, { ws: 'abc' });

        expect(result.current?.href).toEqual(
            `/overview?ws=abc&scope=${network}-${address}`,
        );
    });

    it('labels the account with the name the workspace gave it', async () => {
        const account = generateWorkspaceAccount({
            id: scope,
            network,
            address,
        });
        getWorkspaceSpy.mockResolvedValue(
            generateWorkspace({
                accounts: [account],
                aliases: [
                    {
                        address,
                        network,
                        name: 'Aragon X Treasury',
                        avatar: 'metadata-avatar',
                        updatedAt: 1,
                    },
                ],
            }),
        );

        // The workspace's names reach the hook through the address book.
        const { result } = renderBreadcrumbHook({ dao }, { ws: 'abc' }, 'abc', {
            [address]: 'Aragon X Treasury',
        });

        await waitFor(() =>
            expect(result.current?.label).toEqual('Aragon X Treasury'),
        );
        expect(getWorkspaceSpy).toHaveBeenCalledWith({
            urlParams: { id: 'abc' },
        });
        // The avatar comes with the workspace read.
        await waitFor(() =>
            expect(getAvatarProps(result.current?.avatar)).toEqual(
                expect.objectContaining({
                    avatar: 'metadata-avatar',
                    name: 'Aragon X Treasury',
                    type: WorkspaceAccountType.DAO,
                }),
            ),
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

        const { result } = renderBreadcrumbHook({ dao }, { ws: 'abc' });

        await waitFor(() => expect(getWorkspaceSpy).toHaveBeenCalled());
        expect(result.current?.label).toEqual('Indexed name');
        expect(getAvatarProps(result.current?.avatar).avatar).toEqual(
            'dao-avatar',
        );
    });

    it('labels the account with the truncated address when it has no name', () => {
        const { result } = renderBreadcrumbHook(
            { dao: { ...dao, name: '' } },
            { ws: 'abc' },
        );

        expect(result.current?.label).toEqual(
            addressUtils.truncateAddress(dao.address),
        );
    });

    it('reads the workspace provided by the gate when the URL names none, leaving the workspace off the link', async () => {
        const { result } = renderBreadcrumbHook({ dao }, {}, 'default');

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
