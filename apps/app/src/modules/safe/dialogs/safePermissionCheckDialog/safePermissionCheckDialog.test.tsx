import { Dialog, GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext } from '@/shared/testUtils';
import * as isSafeOwnerApi from '../../hooks/useIsSafeOwner';
import {
    type ISafePermissionCheckDialogParams,
    SafePermissionCheckDialog,
} from './safePermissionCheckDialog';

describe('<SafePermissionCheckDialog /> component', () => {
    const dialogId = 'permission-check';

    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const useIsSafeOwnerSpy = jest.spyOn(isSafeOwnerApi, 'useIsSafeOwner');

    const close = jest.fn();
    const onSuccess = jest.fn();
    const onError = jest.fn();

    const mockOwner = (
        result?: Partial<isSafeOwnerApi.IUseIsSafeOwnerReturn>,
    ) =>
        useIsSafeOwnerSpy.mockReturnValue({
            isOwner: false,
            isLoading: false,
            isUnknown: false,
            ...result,
        });

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(generateDialogContext({ close }));
        mockOwner();
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        useIsSafeOwnerSpy.mockReset();
        close.mockReset();
        onSuccess.mockReset();
        onError.mockReset();
    });

    const createTestComponent = (
        params?: Partial<ISafePermissionCheckDialogParams>,
    ) => {
        const completeParams: ISafePermissionCheckDialogParams = {
            action: 'approve',
            network: Network.ETHEREUM_SEPOLIA,
            safeAddress: '0x0000000000000000000000000000000000000001',
            onSuccess,
            onError,
            ...params,
        };

        return (
            <GukModulesProvider>
                <Dialog.Root open={true}>
                    <SafePermissionCheckDialog
                        location={{ id: dialogId, params: completeParams }}
                    />
                </Dialog.Root>
            </GukModulesProvider>
        );
    };

    it.each(['create', 'reject', 'approve'] as const)(
        'tells a wallet that is not an owner why it cannot %s',
        async (action) => {
            render(createTestComponent({ action }));

            expect(
                screen.getByText(
                    `app.safe.safePermissionCheckDialog.${action}.title`,
                ),
            ).toBeInTheDocument();
            expect(
                screen.getByText('app.safe.safePermissionCheckDialog.notOwner'),
            ).toBeInTheDocument();
            expect(onSuccess).not.toHaveBeenCalled();

            await userEvent.click(
                screen.getByRole('button', {
                    name: 'app.governance.permissionCheckDialog.action',
                }),
            );
            expect(close).toHaveBeenCalledWith(dialogId);
            expect(onError).toHaveBeenCalledTimes(1);
        },
    );

    it('waits while the owners are being read', () => {
        mockOwner({ isLoading: true });
        render(createTestComponent());

        expect(
            screen.getByText('app.governance.permissionCheckDialog.loading'),
        ).toBeInTheDocument();
        expect(screen.queryByRole('button')).not.toBeInTheDocument();
        expect(onSuccess).not.toHaveBeenCalled();
    });

    it.each([
        { label: 'an owner', result: { isOwner: true } },
        {
            label: 'a wallet whose ownership cannot be read',
            result: { isUnknown: true },
        },
    ])('lets $label continue', ({ result }) => {
        mockOwner(result);
        render(createTestComponent());

        expect(close).toHaveBeenCalledWith(dialogId);
        expect(onSuccess).toHaveBeenCalledTimes(1);
        expect(onError).not.toHaveBeenCalled();
    });
});
