import {
    AddressNetworkProvider,
    AddressResolutionProvider,
    addressEntryKey,
    GukModulesProvider,
} from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import type { ISetupBodyForm } from '@/modules/createDao/dialogs/setupBodyDialog';
import { FormWrapper } from '@/shared/testUtils';
import { BodyType } from '../../../types/enum';
import { ProposalCreationMode } from '../createProcessFormDefinitions';
import { ProposalCreationSettingsDefault } from './proposalCreationSettingsDefault';

describe('<ProposalCreationSettingsDefault /> component', () => {
    const address = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
    const body = {
        internalId: 'body-1',
        type: BodyType.EXTERNAL,
        plugin: 'external',
        address,
        isSafe: false,
    } as unknown as ISetupBodyForm;

    it('names an external body with the name saved for the network of the page', () => {
        const entries = new Map([
            [
                addressEntryKey(address, 8453),
                [{ label: 'Base council', source: 'workspace' as const }],
            ],
        ]);

        render(
            <GukModulesProvider>
                <AddressResolutionProvider entries={entries}>
                    <AddressNetworkProvider chainId={8453}>
                        <FormWrapper>
                            <ProposalCreationSettingsDefault
                                body={body}
                                formPrefix="body"
                                mode={ProposalCreationMode.LISTED_BODIES}
                            />
                        </FormWrapper>
                    </AddressNetworkProvider>
                </AddressResolutionProvider>
            </GukModulesProvider>,
        );

        expect(screen.getByText('Base council')).toBeInTheDocument();
    });
});
