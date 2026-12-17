import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import * as executeSelectorsService from '@/modules/governance/api/executeSelectorsService';
import * as daoService from '@/shared/api/daoService';
import * as DialogProvider from '@/shared/components/dialogProvider';
import {
    FormWrapper,
    generateDao,
    generateDaoPlugin,
    generateDialogContext,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import { daoUtils } from '@/shared/utils/daoUtils';
import * as useDownloadProposalActionsHook from '../../../hooks/useDownloadProposalActions';
import { useProposalActionsEditor } from '../../../hooks/useProposalActionsEditor';
import { ImportedContractAbisProvider } from '../../importedContractAbisProvider';
import {
    CreateProposalFormActions,
    type ICreateProposalFormActionsProps,
} from './createProposalFormActions';

describe('<CreateProposalFormActions /> component', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useAllDaoPermissionsSpy = jest.spyOn(
        daoService,
        'useAllDaoPermissions',
    );
    const useAllAllowedActionsSpy = jest.spyOn(
        executeSelectorsService,
        'useAllAllowedActions',
    );
    const useDialogContextSpy = jest.spyOn(DialogProvider, 'useDialogContext');
    const useDownloadProposalActionsSpy = jest.spyOn(
        useDownloadProposalActionsHook,
        'useDownloadProposalActions',
    );
    const getDaoPluginsSpy = jest.spyOn(daoUtils, 'getDaoPlugins');

    beforeEach(() => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: generateDao() }),
        );
        useAllDaoPermissionsSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: [],
            }) as unknown as ReturnType<typeof daoService.useAllDaoPermissions>,
        );
        useAllAllowedActionsSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: [],
            }) as unknown as ReturnType<
                typeof executeSelectorsService.useAllAllowedActions
            >,
        );
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        useDownloadProposalActionsSpy.mockReturnValue({
            isPinning: false,
            hasPinErrors: false,
            handleDownloadActions: jest.fn(),
        });
        getDaoPluginsSpy.mockReturnValue([generateDaoPlugin()]);
    });

    afterEach(() => {
        useDaoSpy.mockReset();
        useAllDaoPermissionsSpy.mockReset();
        useAllAllowedActionsSpy.mockReset();
        useDialogContextSpy.mockReset();
        useDownloadProposalActionsSpy.mockReset();
        getDaoPluginsSpy.mockReset();
    });

    // The wizard step holds the actions of the form, as on the create proposal page.
    const WithEditor = (
        props: Omit<ICreateProposalFormActionsProps, 'editor'>,
    ) => {
        const editor = useProposalActionsEditor({ daoId: props.daoId });
        return <CreateProposalFormActions {...props} editor={editor} />;
    };

    const createTestComponent = (
        props?: Partial<Omit<ICreateProposalFormActionsProps, 'editor'>>,
    ) => {
        const completeProps = {
            daoId: 'test',
            pluginAddress: '0x123',
            ...props,
        };

        return (
            <GukModulesProvider>
                <FormWrapper>
                    <ImportedContractAbisProvider>
                        <WithEditor {...completeProps} />
                    </ImportedContractAbisProvider>
                </FormWrapper>
            </GukModulesProvider>
        );
    };

    it('shows the "Add action" zone in place of an empty state with no actions', () => {
        render(createTestComponent());
        // Heading string comes from GovKit so is not available via i18n key
        expect(screen.queryByText('No actions added')).not.toBeInTheDocument();
        expect(screen.queryByTestId('SMART_CONTRACT')).not.toBeInTheDocument();
        expect(screen.getByTestId('action-composer-zone')).toBeInTheDocument();
    });

    it('renders a button to add an action', () => {
        render(createTestComponent());
        const actionButton = screen.getByRole('button', {
            name: 'app.governance.actionComposer.addAction',
        });
        expect(actionButton).toBeInTheDocument();
    });
});
