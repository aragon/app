import { GukModulesProvider } from '@aragon/gov-ui-kit';
import * as AppKit from '@reown/appkit/react';
import { act, renderHook } from '@testing-library/react';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import * as NextNavigation from 'next/navigation';
import type { ReactNode } from 'react';
import * as wagmi from 'wagmi';
import * as ensModule from '@/modules/ens';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { FeatureFlagsProvider } from '@/shared/components/featureFlagsProvider';
import type { FeatureFlagSnapshot } from '@/shared/featureFlags';
import { generateDialogContext } from '@/shared/testUtils';
import { ApplicationDialogId } from '../../constants/applicationDialogId';
import { useConnectedUser } from './useConnectedUser';

describe('useConnectedUser hook', () => {
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const useConnectionSpy = jest.spyOn(wagmi, 'useConnection');
    const useDisconnectSpy = jest.spyOn(AppKit, 'useDisconnect');
    const useEnsNameSpy = jest.spyOn(ensModule, 'useEnsName');
    const useEnsAvatarSpy = jest.spyOn(ensModule, 'useEnsAvatar');
    const useRouterSpy = jest.spyOn(NextNavigation, 'useRouter');
    const replace = jest.fn();
    const disconnect = jest.fn();

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        useConnectionSpy.mockReturnValue({
            address: '0x123',
        } as unknown as wagmi.UseConnectionReturnType);
        useDisconnectSpy.mockReturnValue({
            disconnect,
        } as unknown as ReturnType<typeof AppKit.useDisconnect>);
        useEnsNameSpy.mockReturnValue({
            data: null,
        } as ReturnType<typeof ensModule.useEnsName>);
        useEnsAvatarSpy.mockReturnValue({
            data: null,
        } as ReturnType<typeof ensModule.useEnsAvatar>);
        useRouterSpy.mockReturnValue({
            replace,
        } as unknown as AppRouterInstance);
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        useConnectionSpy.mockReset();
        useDisconnectSpy.mockReset();
        useEnsNameSpy.mockReset();
        useEnsAvatarSpy.mockReset();
        useRouterSpy.mockReset();
        replace.mockReset();
        disconnect.mockReset();
    });

    const buildFlags = (flags: {
        aragonProfiles: boolean;
        workspaces: boolean;
    }): FeatureFlagSnapshot[] =>
        Object.entries(flags).map(([key, enabled]) => ({
            key: key as FeatureFlagSnapshot['key'],
            name: key,
            description: key,
            enabled,
        }));

    const renderConnectedUser = (
        flags = { aragonProfiles: true, workspaces: true },
    ) =>
        renderHook(() => useConnectedUser(), {
            wrapper: ({ children }: { children: ReactNode }) => (
                <GukModulesProvider>
                    <FeatureFlagsProvider initialSnapshot={buildFlags(flags)}>
                        {children}
                    </FeatureFlagsProvider>
                </GukModulesProvider>
            ),
        });

    it('edits the profile of a wallet with an ENS name and creates one otherwise', () => {
        const { result, rerender } = renderConnectedUser();
        expect(result.current.profileMode).toEqual('create');

        useEnsNameSpy.mockReturnValue({
            data: 'name.eth',
        } as ReturnType<typeof ensModule.useEnsName>);
        rerender();
        expect(result.current.profileMode).toEqual('edit');
    });

    it('offers no profile while Aragon profiles are off', () => {
        const { result } = renderConnectedUser({
            aragonProfiles: false,
            workspaces: true,
        });

        expect(result.current.profileMode).toBeUndefined();
    });

    it('opens the Aragon profile flow in the given mode', () => {
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        const { result } = renderConnectedUser();

        result.current.openProfile('edit');

        expect(open).toHaveBeenCalledWith(
            ApplicationDialogId.ARAGON_PROFILE_INTRO,
            {
                stack: true,
                disableOutsideClick: true,
                params: { mode: 'edit' },
            },
        );
    });

    it('sends a disconnected user to the home route while workspaces are on', async () => {
        const { result } = renderConnectedUser();

        await act(() => result.current.disconnect());

        expect(disconnect).toHaveBeenCalled();
        expect(replace).toHaveBeenCalledWith('/');
    });

    it('keeps a disconnected user on the page while workspaces are off', async () => {
        const { result } = renderConnectedUser({
            aragonProfiles: true,
            workspaces: false,
        });

        await act(() => result.current.disconnect());

        expect(disconnect).toHaveBeenCalled();
        expect(replace).not.toHaveBeenCalled();
    });
});
