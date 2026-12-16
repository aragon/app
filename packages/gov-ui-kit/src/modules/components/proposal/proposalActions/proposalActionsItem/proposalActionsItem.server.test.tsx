/**
 * @jest-environment node
 */
import { renderToString } from 'react-dom/server';
import { Accordion } from '../../../../../core';
import { GukModulesProvider } from '../../../gukModulesProvider';
import { ProposalActionsContextProvider } from '../proposalActionsContext';
import { generateProposalAction, generateProposalActionsContext } from '../proposalActionsTestUtils';
import { ProposalActionsItem } from './proposalActionsItem';

describe('<ProposalActionsItem /> on the server', () => {
    it('renders outside a form without a hook warning', () => {
        const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);

        renderToString(
            <GukModulesProvider>
                <ProposalActionsContextProvider value={generateProposalActionsContext()}>
                    <Accordion.Container isMulti={true}>
                        <ProposalActionsItem action={generateProposalAction()} index={0} />
                    </Accordion.Container>
                </ProposalActionsContextProvider>
            </GukModulesProvider>,
        );

        expect(consoleErrorSpy).not.toHaveBeenCalledWith(expect.stringContaining('Do not call Hooks'));
        consoleErrorSpy.mockRestore();
    });
});
