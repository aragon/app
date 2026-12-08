import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render } from '@testing-library/react';
import * as useIsSafeContractHook from '@/shared/hooks/useIsSafeContract';
import { FormWrapper } from '@/shared/testUtils';
import {
    AddressBookWrapper,
    expectSigningAddress,
} from '@/shared/testUtils/addressBookTestUtils';
import {
    type ISetupBodyDialogExternalAddressProps,
    SetupBodyDialogExternalAddress,
} from './setupBodyDialogExternalAddress';

describe('<SetupBodyDialogExternalAddress /> component', () => {
    const useIsSafeContractSpy = jest.spyOn(
        useIsSafeContractHook,
        'useIsSafeContract',
    );

    const address = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';

    beforeEach(() => {
        useIsSafeContractSpy.mockReturnValue({
            data: false,
            isLoading: false,
        } as unknown as ReturnType<
            typeof useIsSafeContractHook.useIsSafeContract
        >);
    });

    afterEach(() => {
        useIsSafeContractSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<ISetupBodyDialogExternalAddressProps>,
    ) => {
        const completeProps: ISetupBodyDialogExternalAddressProps = {
            daoId: 'ethereum-mainnet-0x123',
            ...props,
        };

        return (
            <GukModulesProvider>
                <FormWrapper defaultValues={{ address }}>
                    <SetupBodyDialogExternalAddress {...completeProps} />
                </FormWrapper>
            </GukModulesProvider>
        );
    };

    it('shows the external address with its name, and the full address in the popover', async () => {
        render(
            <AddressBookWrapper names={{ [address]: 'Council Safe' }}>
                {createTestComponent()}
            </AddressBookWrapper>,
        );

        await expectSigningAddress('Council Safe', address);
    });
});
