import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import type { IProposalActionData } from '@/modules/governance/components/createProposalForm';
import {
    AddressBookWrapper,
    expectSigningAddress,
} from '@/shared/testUtils/addressBookTestUtils';
import {
    buildSafeOwnerFormAction,
    safeOwnerActionTestAddresses,
} from '../../testUtils';
import { SafeActionType } from '../../types/enum/safeActionType';
import {
    type ISafeSwapOwnerActionDetailsProps,
    SafeSwapOwnerActionDetails,
} from './safeSwapOwnerActionDetails';

describe('<SafeSwapOwnerActionDetails /> component', () => {
    const { ownerA, ownerB, ownerD } = safeOwnerActionTestAddresses;

    const createTestComponent = (
        props?: Partial<ISafeSwapOwnerActionDetailsProps>,
    ) => {
        const completeProps: ISafeSwapOwnerActionDetailsProps = {
            action: buildSafeOwnerFormAction(SafeActionType.SWAP_OWNER, {
                prevOwner: ownerA,
                oldOwner: ownerB,
                newOwner: ownerD,
            }) as unknown as IProposalActionData,
            index: 0,
            chainId: 1,
            ...props,
        };

        return (
            <GukModulesProvider>
                <AddressBookWrapper
                    names={{ [ownerB]: 'Old signer', [ownerD]: 'New signer' }}
                >
                    <SafeSwapOwnerActionDetails {...completeProps} />
                </AddressBookWrapper>
            </GukModulesProvider>
        );
    };

    it('captions the replaced owner "Removed" and the new one "Added"', () => {
        render(createTestComponent());

        expect(
            screen.getByText(
                'app.actions.safe.safeSwapOwnerActionDetails.removed',
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                'app.actions.safe.safeSwapOwnerActionDetails.added',
            ),
        ).toBeInTheDocument();
    });

    it('shows the replaced and the new owner with their names and full addresses', async () => {
        render(createTestComponent());

        await expectSigningAddress('Old signer', ownerB);
        await expectSigningAddress('New signer', ownerD);
    });

    it('renders nothing when the owners of the action cannot be read', () => {
        const action = buildSafeOwnerFormAction(SafeActionType.SWAP_OWNER, {
            oldOwner: ownerB,
        }) as unknown as IProposalActionData;
        const { container } = render(createTestComponent({ action }));

        expect(
            screen.queryByText(
                'app.actions.safe.safeSwapOwnerActionDetails.removed',
            ),
        ).not.toBeInTheDocument();
        expect(container).toBeEmptyDOMElement();
    });
});
