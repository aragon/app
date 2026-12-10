import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import type { IProposalActionData } from '@/modules/governance/components/createProposalForm';
import { AddressBookWrapper } from '@/shared/testUtils/addressBookTestUtils';
import {
    buildBackendSafeOwnerAction,
    buildSafeOwnerFormAction,
    safeOwnerActionTestAddresses,
} from '../../testUtils';
import { SafeActionType } from '../../types/enum/safeActionType';
import {
    type ISafeChangeOwnerActionDetailsProps,
    SafeChangeOwnerActionDetails,
} from './safeChangeOwnerActionDetails';

describe('<SafeChangeOwnerActionDetails /> component', () => {
    const { ownerA, ownerD } = safeOwnerActionTestAddresses;

    const createTestComponent = (
        props?: Partial<ISafeChangeOwnerActionDetailsProps>,
    ) => {
        const completeProps: ISafeChangeOwnerActionDetailsProps = {
            action: buildSafeOwnerFormAction(SafeActionType.ADD_OWNER, {
                owner: ownerD,
                _threshold: '3',
            }) as unknown as IProposalActionData,
            index: 0,
            chainId: 1,
            ...props,
        };

        return (
            <GukModulesProvider>
                <AddressBookWrapper names={{ [ownerD]: 'New signer' }}>
                    <SafeChangeOwnerActionDetails {...completeProps} />
                </AddressBookWrapper>
            </GukModulesProvider>
        );
    };

    it('shows the added owner with its name', async () => {
        render(createTestComponent());

        expect(await screen.findByText('New signer')).toBeInTheDocument();
    });

    it('links the owner to the block explorer of the chain', () => {
        render(createTestComponent());

        expect(
            screen
                .getAllByRole('link')
                .some(
                    (link) =>
                        link.getAttribute('href') ===
                        `https://etherscan.io/address/${ownerD}`,
                ),
        ).toBe(true);
    });

    it('shows the owner and threshold of an action decoded by the backend, whose parameters are named by position', async () => {
        const action = buildBackendSafeOwnerAction(SafeActionType.ADD_OWNER, [
            ownerD,
            '3',
        ]);
        render(createTestComponent({ action }));

        expect(await screen.findByText('New signer')).toBeInTheDocument();
        expect(screen.getByText('3')).toBeInTheDocument();
    });

    it('shows the threshold the Safe has after the action', () => {
        render(createTestComponent());

        expect(
            screen.getByText(
                'app.actions.safe.safeChangeOwnerActionDetails.threshold',
            ),
        ).toBeInTheDocument();
        expect(screen.getByText('3')).toBeInTheDocument();
    });

    it('shows the removed owner of a remove owner action', () => {
        const action = buildSafeOwnerFormAction(SafeActionType.REMOVE_OWNER, {
            prevOwner: ownerD,
            owner: ownerA,
            _threshold: '1',
        }) as unknown as IProposalActionData;
        render(createTestComponent({ action }));

        expect(
            screen
                .getAllByRole('link')
                .some((link) => link.getAttribute('href')?.endsWith(ownerA)),
        ).toBe(true);
        expect(screen.getByText('1')).toBeInTheDocument();
    });
});
