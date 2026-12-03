import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render } from '@testing-library/react';
import * as useDaoChainHook from '@/shared/hooks/useDaoChain';
import { FormWrapper } from '@/shared/testUtils';
import {
    AddressBookWrapper,
    expectSigningAddress,
} from '@/shared/testUtils/addressBookTestUtils';
import * as useLockToVoteErc20TokenHook from './hooks/useLockToVoteErc20Token';
import { LockToVoteSetupMembership } from './lockToVoteSetupMembership';
import type { ILockToVoteSetupMembershipProps } from './lockToVoteSetupMembership.api';

describe('<LockToVoteSetupMembership /> component', () => {
    const useDaoChainSpy = jest.spyOn(useDaoChainHook, 'useDaoChain');
    const useLockToVoteErc20TokenSpy = jest.spyOn(
        useLockToVoteErc20TokenHook,
        'useLockToVoteErc20Token',
    );

    const tokenAddress = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';

    beforeEach(() => {
        useDaoChainSpy.mockReturnValue({
            chainId: 1,
        } as unknown as ReturnType<typeof useDaoChainHook.useDaoChain>);
        useLockToVoteErc20TokenSpy.mockReturnValue({
            isError: false,
            isLoading: false,
            data: undefined,
        } as unknown as ReturnType<
            typeof useLockToVoteErc20TokenHook.useLockToVoteErc20Token
        >);
    });

    afterEach(() => {
        useDaoChainSpy.mockReset();
        useLockToVoteErc20TokenSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<ILockToVoteSetupMembershipProps>,
    ) => {
        const completeProps: ILockToVoteSetupMembershipProps = {
            formPrefix: 'body',
            daoId: 'ethereum-mainnet-0x123',
            ...props,
        };

        return (
            <GukModulesProvider>
                <FormWrapper
                    defaultValues={{
                        body: { token: { address: tokenAddress } },
                    }}
                >
                    <LockToVoteSetupMembership {...completeProps} />
                </FormWrapper>
            </GukModulesProvider>
        );
    };

    it('shows the imported token with its name, and the full address in the popover', async () => {
        render(
            <AddressBookWrapper names={{ [tokenAddress]: 'Governance token' }}>
                {createTestComponent()}
            </AddressBookWrapper>,
        );

        await expectSigningAddress('Governance token', tokenAddress);
    });
});
