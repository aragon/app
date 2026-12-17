import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useFormContext, useWatch } from 'react-hook-form';
import { zeroAddress } from 'viem';
import * as wagmi from 'wagmi';
import * as financeService from '@/modules/finance/api/financeService';
import type { IProposalActionData } from '@/modules/governance/components/createProposalForm';
import { TransferAssetAction } from '@/modules/governance/components/createProposalForm/createProposalFormActions/proposalActions/transferAssetAction';
import { UpdateDaoMetadataAction } from '@/modules/governance/components/createProposalForm/createProposalFormActions/proposalActions/updateDaoMetadataAction';
import * as CreateProposalProvider from '@/modules/governance/components/createProposalForm/createProposalFormProvider';
import { useSimulateActions } from '@/modules/governance/hooks/useSimulateActions';
import * as daoService from '@/shared/api/daoService';
import { Network } from '@/shared/api/daoService';
import * as DialogProvider from '@/shared/components/dialogProvider';
import * as useTokenModule from '@/shared/hooks/useToken/useToken';
import {
    generateDao,
    generateDialogContext,
    generateReactQueryResultLoading,
    generateReactQueryResultSuccess,
    ReactQueryWrapper,
} from '@/shared/testUtils';
import { Wizard } from '../../wizard';
import { WizardPageStep } from './wizardPageStep';

// The step's footer with the real kit dropdown, wizard form and simulate hook: what the create proposal, execute
// actions and Safe transaction wizards render on their Add actions step.
describe('<WizardPageStep /> errors from Simulate and from the submit button', () => {
    const formId = 'wizard-form';
    const scrollIntoView = jest.fn();
    const originalGetClientRects = Element.prototype.getClientRects;
    const useDialogContextSpy = jest.spyOn(DialogProvider, 'useDialogContext');
    const useCreateProposalFormContextSpy = jest.spyOn(
        CreateProposalProvider,
        'useCreateProposalFormContext',
    );

    beforeEach(() => {
        Element.prototype.scrollIntoView = scrollIntoView;
        // jsdom has no layout: every element gets a box.
        Element.prototype.getClientRects = () => [{}] as unknown as DOMRectList;
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        useCreateProposalFormContextSpy.mockReturnValue({
            prepareActions: {},
            addPrepareAction: jest.fn(),
        });
    });

    afterEach(() => {
        scrollIntoView.mockReset();
        Element.prototype.getClientRects = originalGetClientRects;
        useDialogContextSpy.mockReset();
        useCreateProposalFormContextSpy.mockReset();
    });

    const Fields: React.FC = () => {
        const { register } = useFormContext();

        return (
            <>
                <input
                    aria-label="Amount"
                    {...register('actions.0.amount', { required: true })}
                />
                <input
                    aria-label="Recipient"
                    {...register('actions.0.receiver', { required: true })}
                />
            </>
        );
    };

    const ActionsStep: React.FC<{ children?: React.ReactNode }> = ({
        children = <Fields />,
    }) => {
        const simulate = useSimulateActions({
            network: Network.ETHEREUM_MAINNET,
            target: { type: 'plugin', pluginAddress: '0xplugin' },
            formId,
        });

        return (
            <WizardPageStep
                description="Add the actions"
                footerTools={
                    <button onClick={() => void simulate?.()} type="button">
                        Simulate
                    </button>
                }
                id="actions"
                meta={{ name: 'Actions' }}
                order={0}
                title="Add actions"
            >
                {children}
            </WizardPageStep>
        );
    };

    const renderWizard = (
        children?: React.ReactNode,
        defaultValues: Record<string, unknown> = { actions: [{ to: '0xto' }] },
    ) =>
        render(
            <GukModulesProvider>
                <Wizard.Root
                    defaultValues={defaultValues}
                    initialSteps={[
                        { id: 'actions', order: 0, meta: { name: 'Actions' } },
                    ]}
                    submitLabel="Publish"
                >
                    <Wizard.Form id={formId}>
                        <ActionsStep>{children}</ActionsStep>
                    </Wizard.Form>
                </Wizard.Root>
            </GukModulesProvider>,
        );

    const pick = (name: string) =>
        userEvent.click(screen.getByRole('button', { name }));

    it.each(['Publish', 'Simulate'])(
        '%s with errors scrolls to and focuses the first error',
        async (name) => {
            renderWizard();

            await pick(name);

            await waitFor(() =>
                expect(
                    screen.getByRole('textbox', { name: 'Amount' }),
                ).toHaveFocus(),
            );
            expect(scrollIntoView.mock.contexts).toContain(
                screen.getByRole('textbox', { name: 'Amount' }),
            );
        },
    );

    it('stops at the first error: no footer alert, no simulation dialog', async () => {
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        renderWizard();

        await pick('Simulate');

        await waitFor(() =>
            expect(
                screen.getByRole('textbox', { name: 'Amount' }),
            ).toHaveFocus(),
        );
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        expect(open).not.toHaveBeenCalled();
    });

    describe('with the real transfer action, whose fields are named with brackets (`actions.[0].amount`)', () => {
        const useDaoSpy = jest.spyOn(daoService, 'useDao');
        const useTokenSpy = jest.spyOn(useTokenModule, 'useToken');
        const useTokenInfoSpy = jest.spyOn(financeService, 'useTokenInfo');
        const useReadContractSpy = jest.spyOn(wagmi, 'useReadContract');
        const useBalanceSpy = jest.spyOn(wagmi, 'useBalance');

        // A new empty transfer, as the action search adds it.
        const emptyTransfer = {
            type: 'TRANSFER',
            from: '',
            to: zeroAddress,
            data: '0x',
            value: '0',
            inputData: { function: 'transfer', contract: '', parameters: [] },
            daoId: 'dao-test',
        };

        beforeEach(() => {
            useDaoSpy.mockReturnValue(
                generateReactQueryResultSuccess({
                    data: generateDao({ id: 'dao-test' }),
                }),
            );
            useTokenSpy.mockReturnValue({
                data: null,
                isLoading: false,
                isError: false,
            });
            useTokenInfoSpy.mockReturnValue(
                generateReactQueryResultLoading() as ReturnType<
                    typeof financeService.useTokenInfo
                >,
            );
            useReadContractSpy.mockReturnValue({
                data: undefined,
            } as unknown as wagmi.UseReadContractReturnType);
            useBalanceSpy.mockReturnValue({
                data: undefined,
            } as unknown as wagmi.UseBalanceReturnType);
        });

        afterEach(() => {
            useDaoSpy.mockReset();
            useTokenSpy.mockReset();
            useTokenInfoSpy.mockReset();
            useReadContractSpy.mockReset();
            useBalanceSpy.mockReset();
        });

        // The action is the live form value, as on the create proposal page.
        const WatchedTransfer: React.FC = () => {
            const watched = useWatch({ name: 'actions.0' }) as object;

            return (
                <TransferAssetAction
                    action={
                        {
                            ...emptyTransfer,
                            ...watched,
                        } as unknown as IProposalActionData
                    }
                    chainId={1}
                    index={0}
                />
            );
        };

        it('Simulate on an empty transfer scrolls to its recipient, the first field, and focuses it', async () => {
            renderWizard(<WatchedTransfer />, { actions: [emptyTransfer] });

            await pick('Simulate');

            const recipient = screen.getByPlaceholderText(
                'app.finance.transferAssetForm.receiver.placeholder',
            );
            await waitFor(() => expect(recipient).toHaveFocus());
            expect(scrollIntoView.mock.contexts).toContain(
                document.querySelector(
                    '[data-form-field="actions.[0].receiver"]',
                ),
            );
        });

        it('says a token must be picked first under the amount of an empty transfer, which holds no value', () => {
            renderWizard(<WatchedTransfer />, { actions: [emptyTransfer] });

            expect(
                screen.getByText('app.finance.assetInput.selectTokenFirst'),
            ).toBeInTheDocument();
            const amount = screen.getByPlaceholderText('0');
            // Read-only, not disabled: a click on it opens the token list.
            expect(amount).toHaveAttribute('readonly');
            // A dim example, never a value: not even the amount "0" of a new transfer.
            expect(amount).toHaveValue(null);
        });
    });

    describe('with the real Set metadata action, whose fields are named with brackets', () => {
        // A new Set metadata action, with its proposed metadata still empty.
        const emptySetMetadata = {
            type: 'MetadataUpdate',
            from: '',
            to: '0x0000000000000000000000000000000000000001',
            data: '0x',
            value: '0',
            inputData: {
                function: 'setMetadata',
                contract: '',
                parameters: [],
            },
            proposedMetadata: { name: '', description: '', resources: [] },
            daoId: 'dao-test',
        };

        it('Simulate on it scrolls to and focuses its first field, the DAO name', async () => {
            renderWizard(
                <ReactQueryWrapper>
                    <UpdateDaoMetadataAction
                        action={
                            emptySetMetadata as unknown as IProposalActionData
                        }
                        index={0}
                    />
                </ReactQueryWrapper>,
                { actions: [emptySetMetadata] },
            );

            await pick('Simulate');

            const name = screen.getByRole('textbox', {
                name: /metadata.name.label/,
            });
            await waitFor(() => expect(name).toHaveFocus());
            expect(name).toHaveAttribute(
                'data-form-field',
                'actions.[0].proposedMetadata.name',
            );
        });
    });
});
