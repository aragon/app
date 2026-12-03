import { Dialog, GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Network } from '@/shared/api/daoService';
import * as ipfsMutations from '@/shared/api/ipfsService/mutations';
import * as blockNavigationContext from '@/shared/components/blockNavigationContext';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext, ReactQueryWrapper } from '@/shared/testUtils';
import {
    WorkspaceAccountInfoStatus,
    WorkspaceAccountInfoType,
    workspaceQueryService,
} from '../../api/workspaceQueryService';
import { workspaceService } from '../../api/workspaceService';
import type { ICreateWorkspaceFormData } from '../../components/createWorkspaceForm';
import { workspaceWelcomeUtils } from '../../utils/workspaceWelcomeUtils';
import {
    type IPublishWorkspaceDialogProps,
    PublishWorkspaceDialog,
} from './publishWorkspaceDialog';

describe('<PublishWorkspaceDialog /> component', () => {
    const setIsBlockedSpy = jest.fn();
    const closeSpy = jest.fn();

    const useBlockNavigationContextSpy = jest.spyOn(
        blockNavigationContext,
        'useBlockNavigationContext',
    );
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const getAccountsSpy = jest.spyOn(workspaceQueryService, 'getAccounts');
    const usePinFileSpy = jest.spyOn(ipfsMutations, 'usePinFile');
    const pinFileSpy = jest.fn();

    // Re-created on every test so that the spy calls through to the real registry by default.
    let createWorkspaceSpy: jest.SpyInstance<
        ReturnType<typeof workspaceService.createWorkspace>
    >;

    beforeEach(() => {
        createWorkspaceSpy = jest.spyOn(workspaceService, 'createWorkspace');

        useBlockNavigationContextSpy.mockReturnValue({
            isBlocked: true,
            setIsBlocked: setIsBlockedSpy,
        });
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ close: closeSpy }),
        );
        getAccountsSpy.mockResolvedValue([
            {
                network: Network.ETHEREUM_SEPOLIA,
                address: '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5',
                type: WorkspaceAccountInfoType.DAO,
                status: WorkspaceAccountInfoStatus.AVAILABLE,
                indexed: true,
            },
        ]);
        usePinFileSpy.mockReturnValue({
            mutateAsync: pinFileSpy,
        } as unknown as ReturnType<typeof ipfsMutations.usePinFile>);
        pinFileSpy.mockResolvedValue({ IpfsHash: 'pinned-cid' });
    });

    afterEach(() => {
        useBlockNavigationContextSpy.mockReset();
        useDialogContextSpy.mockReset();
        getAccountsSpy.mockReset();
        usePinFileSpy.mockReset();
        pinFileSpy.mockReset();
        createWorkspaceSpy.mockRestore();
        setIsBlockedSpy.mockClear();
        closeSpy.mockClear();
        localStorage.clear();
    });

    const buildValues = (
        values?: Partial<ICreateWorkspaceFormData>,
    ): ICreateWorkspaceFormData => ({
        name: 'Demo Workspace',
        description: 'A demo workspace',
        resources: [],
        targets: [],
        accounts: [
            {
                address: '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5',
                network: Network.ETHEREUM_SEPOLIA,
            },
        ],
        ...values,
    });

    const createTestComponent = (
        props?: Partial<IPublishWorkspaceDialogProps>,
    ) => {
        const completeProps: IPublishWorkspaceDialogProps = {
            location: {
                id: 'PUBLISH_WORKSPACE',
                params: { values: buildValues() },
            },
            ...props,
        };

        return (
            <ReactQueryWrapper>
                <GukModulesProvider>
                    <Dialog.Root open={true}>
                        <PublishWorkspaceDialog {...completeProps} />
                    </Dialog.Root>
                </GukModulesProvider>
            </ReactQueryWrapper>
        );
    };

    const getSubmitButton = () =>
        screen.getByRole('button', {
            name: /publishWorkspaceDialog.create.submit/,
        });

    it.each([
        ['an account', 'account'],
        ['the workspace', 'workspace'],
    ])(
        'says the limit and creates nothing when %s has more than 10 links',
        async (_, holder) => {
            const links = Array.from({ length: 11 }, (_, i) => ({
                name: `Site ${i.toString()}`,
                url: `site${i.toString()}.org`,
            }));
            const values = buildValues(
                holder === 'workspace'
                    ? { resources: links }
                    : {
                          accounts: [
                              {
                                  address:
                                      '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5',
                                  network: Network.ETHEREUM_SEPOLIA,
                                  metadata: {
                                      name: 'Ops',
                                      description: '',
                                      resources: links,
                                  },
                              },
                          ],
                      },
            );
            render(
                createTestComponent({
                    location: { id: 'PUBLISH_WORKSPACE', params: { values } },
                }),
            );

            await userEvent.click(getSubmitButton());

            // The message names what goes over the limit.
            const name = holder === 'workspace' ? values.name : 'Ops';
            expect(
                await screen.findByText(
                    new RegExp(
                        `publishWorkspaceDialog.create.tooManyLinks.*name=${name}`,
                    ),
                ),
            ).toBeInTheDocument();
            expect(pinFileSpy).not.toHaveBeenCalled();
            expect(createWorkspaceSpy).not.toHaveBeenCalled();
        },
    );

    it('checks a link typed without a protocol as it is saved, with https:// added', async () => {
        // 2044 characters as typed, 2052 once saved: over the 2048 limit.
        const url = `site.org/${'a'.repeat(2035)}`;
        const values = buildValues({ resources: [{ name: 'Site', url }] });
        render(
            createTestComponent({
                location: { id: 'PUBLISH_WORKSPACE', params: { values } },
            }),
        );

        await userEvent.click(getSubmitButton());

        expect(
            await screen.findByText(
                /publishWorkspaceDialog.create.linkTooLong/,
            ),
        ).toBeInTheDocument();
        expect(createWorkspaceSpy).not.toHaveBeenCalled();
    });

    it('says which link is too long and creates nothing', async () => {
        const values = buildValues({
            resources: [{ name: 'Site', url: `site.org/${'a'.repeat(2048)}` }],
        });
        render(
            createTestComponent({
                location: { id: 'PUBLISH_WORKSPACE', params: { values } },
            }),
        );

        await userEvent.click(getSubmitButton());

        expect(
            await screen.findByText(
                new RegExp(
                    `publishWorkspaceDialog.create.linkTooLong.*name=${values.name}`,
                ),
            ),
        ).toBeInTheDocument();
        expect(createWorkspaceSpy).not.toHaveBeenCalled();
    });

    it('does not unblock the navigation before the workspace is created', () => {
        render(createTestComponent());

        expect(getSubmitButton()).toBeInTheDocument();
        expect(setIsBlockedSpy).not.toHaveBeenCalledWith(false);
    });

    it('unblocks the navigation and displays the success link once the workspace is created', async () => {
        render(createTestComponent());

        await userEvent.click(getSubmitButton());

        const successLink = await screen.findByRole('link', {
            name: /publishWorkspaceDialog.button.success/,
        });

        expect(successLink).toHaveAttribute(
            'href',
            '/workspace/demo-workspace/all/overview',
        );
        expect(setIsBlockedSpy).toHaveBeenCalledWith(false);
    });

    it('creates a workspace holding no account without resolving account types', async () => {
        render(
            createTestComponent({
                location: {
                    id: 'PUBLISH_WORKSPACE',
                    params: { values: buildValues({ accounts: [] }) },
                },
            }),
        );

        await userEvent.click(getSubmitButton());
        await screen.findByRole('link', {
            name: /publishWorkspaceDialog.button.success/,
        });

        expect(getAccountsSpy).not.toHaveBeenCalled();
        await expect(
            workspaceService.getWorkspace({
                urlParams: { id: 'demo-workspace' },
            }),
        ).resolves.toMatchObject({ accounts: [] });
    });

    it('owes the welcome dialog once the workspace is created', async () => {
        const markPendingWelcomeSpy = jest.spyOn(
            workspaceWelcomeUtils,
            'markPendingWelcome',
        );

        render(createTestComponent());

        await userEvent.click(getSubmitButton());
        await screen.findByRole('link', {
            name: /publishWorkspaceDialog.button.success/,
        });

        expect(markPendingWelcomeSpy).toHaveBeenCalledTimes(1);
        markPendingWelcomeSpy.mockRestore();
    });

    it('closes the dialog when navigating to the created workspace', async () => {
        render(createTestComponent());

        await userEvent.click(getSubmitButton());
        await userEvent.click(
            await screen.findByRole('link', {
                name: /publishWorkspaceDialog.button.success/,
            }),
        );

        expect(closeSpy).toHaveBeenCalledWith('PUBLISH_WORKSPACE');
    });

    it('keeps the navigation blocked and offers a retry when the creation fails', async () => {
        createWorkspaceSpy.mockRejectedValue(new Error('failed'));
        render(createTestComponent());

        await userEvent.click(getSubmitButton());

        await waitFor(() =>
            expect(
                screen.getByRole('button', {
                    name: /publishWorkspaceDialog.button.retry/,
                }),
            ).toBeInTheDocument(),
        );
        expect(setIsBlockedSpy).not.toHaveBeenCalledWith(false);
    });
});
