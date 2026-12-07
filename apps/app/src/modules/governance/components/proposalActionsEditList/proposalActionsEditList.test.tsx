import { AddressOutput, GukModulesProvider } from '@aragon/gov-ui-kit';
import { render } from '@testing-library/react';
import { FormWrapper } from '@/shared/testUtils';
import {
    AddressBookWrapper,
    expectSigningAddress,
} from '@/shared/testUtils/addressBookTestUtils';
import { generateProposalAction } from '../../testUtils';
import type { IProposalActionData } from '../createProposalForm';
import {
    type IProposalActionsEditListProps,
    ProposalActionsEditList,
} from './proposalActionsEditList';

describe('<ProposalActionsEditList /> component', () => {
    const recipient = '0xa0Ab554dEa45be64F12E3B0085DDC59852eFF9fc';

    const createTestComponent = (
        props?: Partial<IProposalActionsEditListProps>,
    ) => {
        const action: IProposalActionData = {
            ...generateProposalAction({ type: 'transfer', to: recipient }),
            fieldId: 'action-1',
            meta: undefined,
        };
        const completeProps: IProposalActionsEditListProps = {
            actionsMerged: [action],
            customActionComponents: {
                transfer: () => <AddressOutput address={recipient} />,
            },
            getArrayControls: () => ({
                moveUp: { label: 'up', onClick: jest.fn(), disabled: true },
                moveDown: { label: 'down', onClick: jest.fn(), disabled: true },
                remove: {
                    label: 'remove',
                    onClick: jest.fn(),
                    disabled: false,
                },
            }),
            ...props,
        };

        return (
            <GukModulesProvider>
                <FormWrapper defaultValues={{ actions: [action] }}>
                    <ProposalActionsEditList {...completeProps} />
                </FormWrapper>
            </GukModulesProvider>
        );
    };

    it('shows the addresses of the actions being built with their name, and the full address in the popover', async () => {
        render(
            <AddressBookWrapper names={{ [recipient]: 'Treasury' }}>
                {createTestComponent()}
            </AddressBookWrapper>,
        );

        await expectSigningAddress('Treasury', recipient);
    });
});
