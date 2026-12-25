import { DevTool } from '@hookform/devtools';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { FormProvider, useForm } from 'react-hook-form';
import { DefinitionList } from '../../../../../core';
import { type IProposalActionComponentProps, type IProposalActionsItemProps, ProposalActions } from '../index';
import { generateProposalAction } from '../proposalActionsTestUtils';

const CustomActionView = (props: IProposalActionComponentProps) => {
    const { action } = props;

    return (
        <DefinitionList.Container className="w-full">
            <DefinitionList.Item term="Function">{action.inputData?.function}</DefinitionList.Item>
            <DefinitionList.Item term="Target">{action.to}</DefinitionList.Item>
        </DefinitionList.Container>
    );
};

const defaultRender = (props: IProposalActionsItemProps) => {
    const methods = useForm({ mode: 'onTouched', defaultValues: props.action });

    return (
        <FormProvider {...methods}>
            <ProposalActions.Root>
                <ProposalActions.Container emptyStateDescription="Proposal has no actions">
                    <ProposalActions.Item {...props} />
                </ProposalActions.Container>
            </ProposalActions.Root>
            <DevTool control={methods.control} />
        </FormProvider>
    );
};

const meta: Meta<typeof ProposalActions.Item> = {
    title: 'Modules/Proposal/ProposalActions/ProposalActions.Item',
    component: ProposalActions.Item,
    parameters: {
        design: {
            type: 'figma',
            url: 'https://www.figma.com/design/ISSDryshtEpB7SUSdNqAcw/Governance-UI-Kit?node-id=16738-8439&t=tQiF5klPD9cjUit6-4',
        },
    },
};

type Story = StoryObj<typeof ProposalActions.Item>;

/**
 * For verified actions with parameters, the ProposalActions.Item component renders the DECODED view by default and disables the BASIC view.
 */
export const VerifiedDecoded: Story = {
    render: defaultRender,
    args: {
        index: 0,
        action: generateProposalAction({
            value: '0',
            data: '000000000000000000000000000000000000000000000000000000000000000f5df40000000000000000000000000000000000000000000000000000000000000000',
            to: '0xf067de59A16D9C252BD4319C34B8858ef96c0aa8',
            inputData: {
                function: 'exactInputSingle',
                contract: 'Uniswap V3: Router',
                parameters: [
                    {
                        name: 'tokenIn',
                        type: 'address',
                        value: '0xbe9F61555F50DD6167f2772e9CF7519790d96624',
                        notice: 'The token in',
                    },
                    {
                        name: 'tokenOut',
                        type: 'address',
                        value: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
                        notice: 'The token out',
                    },
                    {
                        name: 'fee',
                        type: 'uint24',
                        value: '3000',
                    },
                    {
                        name: 'recipient',
                        type: 'address',
                        value: '0x80CB2f4f9B403C4C418C597d96c95FE14FD344a6',
                    },
                    {
                        name: 'exact',
                        type: 'bool',
                        value: false,
                    },
                ],
            },
        }),
    },
};

/**
 * For verified actions without parameters, the ProposalActions.Item component renders the RAW view by default and disables the DECODED and BASIC views.
 */
export const VerifiedRaw: Story = {
    render: defaultRender,
    args: {
        index: 0,
        action: generateProposalAction({
            value: '100000000000',
            data: '0x',
            to: '0x767f4616E322e36AF4d2d63f0b35c256545b25C9',
            inputData: {
                function: 'depositETH',
                contract: 'UniBridge',
                parameters: [],
            },
        }),
    },
};

/**
 * For unverified actions, the ProposalActions.Item component renders the RAW view by default and disables the DECODED and BASIC views.
 */
export const Unverified: Story = {
    render: defaultRender,
    args: {
        index: 0,
        action: generateProposalAction({
            value: '0',
            to: '0x80CB2f4f9B403C4C418C597d96c95FE14FD344a6',
            data: '0x414bf389000000000000000000000000be9f61555f50dd6167f2772e9cf7519790d96624000000000000000000000000',
        }),
    },
};

/**
 * When a `CustomComponent` is passed, the ProposalActions.Item component renders it as the BASIC view by default.
 */
export const CustomView: Story = {
    render: defaultRender,
    args: {
        index: 0,
        CustomComponent: CustomActionView,
        action: generateProposalAction({
            to: '0x96208a79d4f3386922ebEc815EF1C0d02b48Eb70',
            inputData: {
                function: 'addAddresses',
                contract: 'Multisig',
                parameters: [
                    { name: '_members', type: 'address[]', value: ['0x15b4bfc1c85ffbdb6d7d0eb9f30c49657dfb1f5b'] },
                ],
            },
        }),
    },
};

/**
 * Actions are displayed with a warning feedback if they are not native transfers but have a value greater than 0.
 */
export const Warning: Story = {
    render: defaultRender,
    args: {
        index: 0,
        action: generateProposalAction({
            value: '8943160000000000000',
            to: '0xf21661D0D1d76d3ECb8e1B9F1c923DBfffAe4097',
            data: '0x095ea7b30000000000000000000000000000000000001ff3684f28c67538d4d072c22734000000000000000000000000000000000000000000000027f27af9f4dab7f940',
            inputData: {
                function: 'approve',
                contract: 'Uniswap Token',
                parameters: [
                    { name: 'spender', type: 'address', value: '0x0000000000001fF3684f28c67538d4D072C22734' },
                    { name: 'amount', type: 'uint256', value: '736895571409046600000' },
                ],
            },
        }),
    },
};

/**
 * For raw-calldata fallback actions, the RAW view is shown and a decode warning alert is displayed
 * above the raw fields to indicate that decoded details may be incomplete, even when metadata/ABI is present.
 */
export const DecodeWarningRawOnly: Story = {
    render: defaultRender,
    args: {
        index: 0,
        action: generateProposalAction({
            type: 'RAW_CALLDATA',
            value: '0',
            to: '0x8CfE248EC9779A53D7CC684010E3f87A6f735B6E',
            data: '0x3d4ebc5b0000000000000000000000000000000000000000000000000000000000000000',
            inputData: {
                function: 'setParameter',
                contract: 'GovernancePlugin',
                parameters: [],
            },
        }),
    },
};

/**
 * When the `arrayControls` property is set with editMode enabled, the ProposalActions.Item component renders
 * movement controls (up/down buttons with counter) in the footer and a remove button in the header.
 * In edit mode, the accordion stays expanded and cannot be collapsed by the user.
 */
export const Moveable: Story = {
    render: (props) => {
        const methods = useForm({ mode: 'onTouched', defaultValues: props.action });
        const noOpActionsChange = () => undefined;

        return (
            <FormProvider {...methods}>
                <ProposalActions.Root
                    editMode={true}
                    expandedActions={['0']}
                    onExpandedActionsChange={noOpActionsChange}
                >
                    <ProposalActions.Container emptyStateDescription="Proposal has no actions">
                        <ProposalActions.Item {...props} />
                    </ProposalActions.Container>
                </ProposalActions.Root>
                <DevTool control={methods.control} />
            </FormProvider>
        );
    },
    args: {
        index: 0,
        action: generateProposalAction({
            to: '0x6Fd81BD615Eae73D495127BE4AC4cCcbE5a28CaD',
            value: '98645312',
            data: '0x',
            inputData: { function: 'transfer', contract: 'ETH', parameters: [] },
        }),
        editMode: true,
        actionCount: 6,
        arrayControls: {
            moveDown: { label: 'Move down', onClick: () => null, disabled: true },
            moveUp: { label: 'Move up', onClick: () => null, disabled: false },
            remove: { label: 'Remove', onClick: () => null, disabled: false },
        },
    },
};

/**
 * Use the `warnings` property for what the action itself does not tell, such as how it is executed.
 */
export const Warnings: Story = {
    render: defaultRender,
    args: {
        index: 0,
        action: generateProposalAction({
            to: '0x767f4616E322e36AF4d2d63f0b35c256545b25C9',
            inputData: { function: 'signMessage', contract: 'SignMessageLib', parameters: [] },
        }),
        warnings: [
            {
                message: 'Runs code from an external contract address',
                description: "This action runs another contract's code as if it were the Safe's own.",
            },
        ],
    },
};

/**
 * The contract and/or function names are truncated when too long or on small viewports.
 */
export const LongNames: Story = {
    render: defaultRender,
    args: {
        index: 0,
        action: generateProposalAction({
            to: '0x767f4616E322e36AF4d2d63f0b35c256545b25C9',
            inputData: {
                function:
                    'determineAndCalculateIndividualUserVotingPowerBasedOnAllStakedTokensDelegatedVotesAndDynamicWeightAdjustments',
                contract:
                    'ComprehensiveAdvancedGovernanceTokenWithIntegratedVotingRewardDistributionMechanismAndMultiLayerAdapterInterface',
                parameters: [],
            },
        }),
    },
};

export default meta;
