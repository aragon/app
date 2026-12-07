import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render } from '@testing-library/react';
import * as useDaoChainHook from '@/shared/hooks/useDaoChain';
import * as useHelpCenterLinkHook from '@/shared/hooks/useHelpCenterLink';
import { FormWrapper } from '@/shared/testUtils';
import {
    AddressBookWrapper,
    expectSigningAddress,
} from '@/shared/testUtils/addressBookTestUtils';
import * as useGovernanceTokenHook from '../../hooks/useGovernanceToken';
import {
    type ITokenSetupMembershipImportTokenProps,
    TokenSetupMembershipImportToken,
} from './tokenSetupMembershipImportToken';

describe('<TokenSetupMembershipImportToken /> component', () => {
    const useDaoChainSpy = jest.spyOn(useDaoChainHook, 'useDaoChain');
    const useHelpCenterLinkSpy = jest.spyOn(
        useHelpCenterLinkHook,
        'useHelpCenterLink',
    );
    const useGovernanceTokenSpy = jest.spyOn(
        useGovernanceTokenHook,
        'useGovernanceToken',
    );

    const tokenAddress = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';

    beforeEach(() => {
        useHelpCenterLinkSpy.mockReturnValue('https://help.test/import-token');
        useDaoChainSpy.mockReturnValue({
            chainId: 1,
        } as unknown as ReturnType<typeof useDaoChainHook.useDaoChain>);
        useGovernanceTokenSpy.mockReturnValue({
            isError: false,
            isLoading: false,
            data: {
                token: undefined,
                isDelegationCompatible: false,
                isGovernanceCompatible: false,
            },
        } as unknown as ReturnType<
            typeof useGovernanceTokenHook.useGovernanceToken
        >);
    });

    afterEach(() => {
        useDaoChainSpy.mockReset();
        useHelpCenterLinkSpy.mockReset();
        useGovernanceTokenSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<ITokenSetupMembershipImportTokenProps>,
    ) => {
        const completeProps: ITokenSetupMembershipImportTokenProps = {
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
                    <TokenSetupMembershipImportToken {...completeProps} />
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
