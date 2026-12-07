import { clipboardUtils, Dialog, GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { generateDialogContext } from '@/shared/testUtils';
import { DepositDialog, type IDepositDialogProps } from './depositDialog';

describe('<DepositDialog /> component', () => {
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const clipboardCopySpy = jest.spyOn(clipboardUtils, 'copy');

    const address = '0x7e1f9a2b44c0d3a85e6b19f2c7d48a03e5b6c912';

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(generateDialogContext());
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        clipboardCopySpy.mockReset();
    });

    const createTestComponent = (props?: Partial<IDepositDialogProps>) => {
        const completeProps: IDepositDialogProps = {
            location: {
                id: 'DEPOSIT',
                params: {
                    network: Network.ETHEREUM_MAINNET,
                    address,
                    name: 'Kestrel DAO',
                },
            },
            ...props,
        };

        return (
            <GukModulesProvider>
                <Dialog.Root open={true}>
                    <DepositDialog {...completeProps} />
                </Dialog.Root>
            </GukModulesProvider>
        );
    };

    it('throws when the parameters are not set', () => {
        const consoleErrorSpy = jest
            .spyOn(console, 'error')
            .mockImplementation(() => undefined);

        expect(() =>
            render(createTestComponent({ location: { id: 'DEPOSIT' } })),
        ).toThrow();

        consoleErrorSpy.mockRestore();
    });

    it('renders the title and the description of the dialog', () => {
        render(createTestComponent());

        expect(
            screen.getByRole('dialog', { name: /depositDialog\.title$/ }),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/depositDialog\.description$/),
        ).toBeInTheDocument();
    });

    it('renders the name and the network of the account', () => {
        render(createTestComponent());

        expect(screen.getByText(/depositDialog\.name$/)).toBeInTheDocument();
        expect(screen.getByText('Kestrel DAO')).toBeInTheDocument();
        expect(screen.getByText(/depositDialog\.network$/)).toBeInTheDocument();
        expect(
            screen.getByText(networkDefinitions[Network.ETHEREUM_MAINNET].name),
        ).toBeInTheDocument();
    });

    it('renders the full address with a button to copy it', async () => {
        render(createTestComponent());

        expect(screen.getByText(/depositDialog\.address$/)).toBeInTheDocument();
        expect(screen.getByText(address)).toBeInTheDocument();

        await userEvent.click(screen.getByRole('button', { name: 'Copy' }));
        expect(clipboardCopySpy).toHaveBeenCalledWith(address);
    });

    it('closes the dialog by its id from the header', async () => {
        const close = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ close }));
        render(createTestComponent());

        const buttons = screen.getAllByRole('button');
        await userEvent.click(buttons[0]);

        expect(close).toHaveBeenCalledWith('DEPOSIT');
    });
});
