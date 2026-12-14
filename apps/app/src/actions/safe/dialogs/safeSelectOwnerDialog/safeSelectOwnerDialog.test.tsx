import { Dialog, GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getAddress } from 'viem';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext } from '@/shared/testUtils';
import {
    type ISafeSelectOwnerDialogParams,
    SafeSelectOwnerDialog,
} from './safeSelectOwnerDialog';

describe('<SafeSelectOwnerDialog /> component', () => {
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const ownerA = getAddress('0x000000000000000000000000000000000000000a');
    const ownerB = getAddress('0x000000000000000000000000000000000000000b');

    afterEach(() => {
        useDialogContextSpy.mockReset();
    });

    const renderDialog = (params?: Partial<ISafeSelectOwnerDialogParams>) => {
        const close = jest.fn();
        const onOwnerSelected = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ close }));

        render(
            <GukModulesProvider>
                <Dialog.Root open={true}>
                    <SafeSelectOwnerDialog
                        location={{
                            id: 'SAFE_ACTION_SELECT_OWNER',
                            params: {
                                title: 'Select owner',
                                owners: [ownerA, ownerB],
                                onOwnerSelected,
                                ...params,
                            },
                        }}
                    />
                </Dialog.Root>
            </GukModulesProvider>,
        );

        return { close, onOwnerSelected };
    };

    it('renders the title and an item per owner', () => {
        renderDialog();

        expect(screen.getByText('Select owner')).toBeInTheDocument();
        expect(screen.getByText(/0x0000…000A/i)).toBeInTheDocument();
        expect(screen.getByText(/0x0000…000B/i)).toBeInTheDocument();
    });

    it('selects the clicked owner and closes only its own dialog', async () => {
        const { close, onOwnerSelected } = renderDialog();

        await userEvent.click(
            screen.getAllByRole('button', { name: /0x0000…000B/i })[0],
        );

        expect(onOwnerSelected).toHaveBeenCalledWith(ownerB);
        expect(close).toHaveBeenCalledWith('SAFE_ACTION_SELECT_OWNER');
    });
});
