import { Dialog, GukModulesProvider } from '@aragon/gov-ui-kit';
import { render } from '@testing-library/react';
import { Network } from '@/shared/api/daoService';
import {
    PolicyInterfaceType,
    PolicyStrategyType,
} from '@/shared/api/daoService/domain/daoPolicy';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { DialogAddressBoundary } from '@/shared/components/dialogRoot';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import { generateDialogContext } from '@/shared/testUtils';
import {
    AddressBookWrapper,
    expectSigningAddress,
} from '@/shared/testUtils/addressBookTestUtils';
import { CapitalFlowDialogId } from '../../constants/capitalFlowDialogId';
import { capitalFlowDialogsDefinitions } from '../../constants/capitalFlowDialogsDefinitions';
import { DispatchDialog, type IDispatchDialogParams } from './dispatchDialog';

jest.mock('@/shared/components/dialogProvider');
jest.mock('@/shared/hooks/useDaoChain');

describe('<DispatchDialog /> component', () => {
    const router = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
    const params: IDispatchDialogParams = {
        network: Network.ETHEREUM_MAINNET,
        policy: {
            address: router,
            interfaceType: PolicyInterfaceType.ROUTER,
            strategy: { type: PolicyStrategyType.ROUTER },
            release: '1',
            build: '1',
            blockTimestamp: 0,
            transactionHash: '0x123',
        },
    };

    beforeEach(() => {
        jest.mocked(useDialogContext).mockReturnValue(generateDialogContext());
        jest.mocked(useDaoChain).mockReturnValue({
            buildEntityUrl: () => 'https://explorer.test/address',
        } as unknown as ReturnType<typeof useDaoChain>);
    });

    it('shows the router with its name, and the full address in the popover', async () => {
        render(
            <GukModulesProvider>
                <AddressBookWrapper names={{ [router]: 'Main router' }}>
                    <Dialog.Root open={true}>
                        <DialogAddressBoundary
                            definition={
                                capitalFlowDialogsDefinitions[
                                    CapitalFlowDialogId.DISPATCH
                                ]
                            }
                        >
                            <DispatchDialog
                                location={{
                                    id: CapitalFlowDialogId.DISPATCH,
                                    params,
                                }}
                            />
                        </DialogAddressBoundary>
                    </Dialog.Root>
                </AddressBookWrapper>
            </GukModulesProvider>,
        );

        await expectSigningAddress('Main router', router);
    });
});
