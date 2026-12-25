import type { ReactNode } from 'react';
import type { Hex, TransactionReceipt } from 'viem';
import type { Network } from '@/shared/api/daoService';
import type { TransactionType } from '@/shared/api/transactionService';
import type { IUseStepperReturn } from '@/shared/hooks/useStepper';
import type { IAnalyticsPrivateProps } from '@/shared/utils/analyticsUtils';
import type { IStepperStep } from '@/shared/utils/stepperUtils';
import type { ITransactionRequest } from '@/shared/utils/transactionUtils';
import type {
    ITransactionInfo,
    ITransactionStatusStepMeta,
} from '../transactionStatus';

export interface IBuildTransactionDialogSuccessLinkHref {
    /**
     * Receipt of the transaction used for building the success link.
     */
    receipt: TransactionReceipt;
    /**
     * Slug of the proposal only passed if the transaction type is creating a proposal.
     */
    slug?: string;
}

// Static or dynamic link based displayed as success transaction link.
export type TransactionDialogSuccessLinkHref =
    | string
    | ((params: IBuildTransactionDialogSuccessLinkHref) => string);

export interface ITransactionDialogActionParams {
    /**
     * Callback to be triggered if an error occurs to properly monitor the transaction status.
     */
    onError: (error: unknown) => void;
}

// Default steps of the TransactionDialog component
export enum TransactionDialogStep {
    PREPARE = 'PREPARE',
    APPROVE = 'APPROVE',
    CONFIRM = 'CONFIRM',
    INDEXING = 'INDEXING',
}

export interface ITransactionDialogStepMeta extends ITransactionStatusStepMeta {
    /**
     * Action to be triggered to advance the transaction step.
     */
    action?: (params: ITransactionDialogActionParams) => void;
    /**
     * Automatically triggers the action when the step is active.
     */
    auto?: boolean;
    /**
     * Label of the primary action while the step is active, in any of its states. Used by custom flows only, instead of
     * the submit label and "Retry".
     */
    actionLabel?: string;
}

export interface ITransactionDialogStep<TCustomStepId extends string = string>
    extends IStepperStep<ITransactionDialogStepMeta, TCustomStepId> {}

export interface ITransactionDialogSuccessLink {
    /**
     * Label of the success link.
     */
    label: string;
    /**
     * URL of the success link.
     */
    href?: TransactionDialogSuccessLinkHref;
    /**
     * Callback triggered on success link click.
     */
    onClick?: (receipt: TransactionReceipt) => void;
}

export interface ITransactionDialogAnalytics {
    /**
     * Product flow that opened this transaction dialog.
     */
    flow?: string;
    /**
     * Low-cardinality analytics classification of the transaction within the product flow. Emitted
     * on `transaction_*` events as `transactionTypeEvent`. Distinct from the backend
     * `transactionType` enum prop, which is intentionally not sent to analytics.
     */
    transactionTypeEvent?: string;
    /**
     * Account the transaction is for, sent to the events store only; the dialog adds the transaction hash once sent.
     */
    privateProps?: IAnalyticsPrivateProps;
}

export interface ITransactionDialogProps<
    TCustomStepId extends string = string,
> {
    /**
     * Orchestration mode. Managed (default) drives wagmi send/receipt and appends the default
     * PREPARE/APPROVE/CONFIRM(/INDEXING) steps. Use the discriminated custom mode
     * (`ITransactionDialogCustomProps`) for caller-driven flows that own their own steps.
     */
    mode?: 'managed';
    /**
     * Title of the dialog.
     */
    title: string;
    /**
     * Description of the dialog.
     */
    description: string;
    /**
     * Describes the action for the pending-transaction manager: how to resume it and how to scope
     * duplicate detection. Every field is optional — omit `intent` entirely for one-off inline
     * transactions that need neither resume-by-explicit-id nor duplicate detection.
     */
    intent?: {
        /**
         * Stable identity used to resume an in-flight send on re-open. Defaults to a hash of the
         * prepared transaction; pass an explicit `buildIntentId` only when the calldata is
         * non-deterministic across re-opens (e.g. a proposal's relative end date, or freshly deployed
         * contract addresses).
         */
        id?: string;
        /**
         * Opaque scope (e.g. a DAO + plugin key) stored with the pending transaction so duplicate
         * detection can be narrowed to the same context. Combined with `transactionType` by the caller.
         */
        scope?: string;
    };
    /**
     * Label for the submit button used as fallback when the specific step state label is not set.
     */
    submitLabel: string;
    /**
     * Label for the submit button used when the transaction has been successful.
     */
    successLink?: ITransactionDialogSuccessLink;
    /**
     * Id of this dialog: closes only this dialog of the stack on cancel and success; omitted closes all.
     */
    dialogId?: string;
    /**
     * Replaces the fallback navigation of "Proceed anyway" during indexing; called with the receipt.
     */
    onProceedAnyway?: (receipt: TransactionReceipt) => void;
    /**
     * Disables Cancel while the wallet prompt is open, and ignores Escape then, while Cancel is disabled and from
     * confirmation until the success action ("Proceed anyway" included), so e.g. a deployment can't be dropped;
     * otherwise Escape closes by `dialogId`.
     * @default false
     */
    preventCloseWhileBusy?: boolean;
    /**
     * Custom steps needed for the transaction.
     */
    customSteps?: ITransactionDialogStep<TCustomStepId>[];
    /**
     * Information about the stepper in the current transaction dialog.
     */
    transactionInfo?: ITransactionInfo;
    /**
     * Stepper utilities for the transaction state.
     */
    stepper: IUseStepperReturn<
        ITransactionDialogStepMeta,
        TCustomStepId | TransactionDialogStep
    >;
    /**
     * Callback to be used for preparing the transaction to send to the wallet.
     */
    prepareTransaction: () => Promise<ITransactionRequest>;
    /**
     * Label of the prepare step for a known error of `prepareTransaction`. The generic label is used without one.
     */
    getPrepareErrorLabel?: (error: unknown) => string | undefined;
    /**
     * Callback called on cancel button click.
     */
    onCancelClick?: () => void;
    /**
     * Whether a mined transaction did what the dialog is for. The confirm step fails otherwise, as a transaction
     * cancelled or replaced in the wallet is mined too. Every mined transaction completes the dialog without it.
     */
    verifyReceipt?: (receipt: TransactionReceipt) => boolean;
    /**
     * Callback called when the transaction has been successfully included on the block.
     */
    onSuccess?: (receipt: TransactionReceipt) => void;
    /**
     * Callback fired exactly once when the backend reports the transaction as indexed (isProcessed
     * transitions to true); the slug is only populated for proposal-creation transactions.
     */
    onIndexed?: (result: { slug?: string }) => void;
    /**
     * The Network the user must be connected to for the transaction.
     * @default Network.ETHEREUM_MAINNET
     */
    network?: Network;
    /**
     * Children of the component.
     */
    children?: ReactNode;
    /**
     * Type of the transaction to determine whether or not to show the indexing step.
     */
    transactionType?: TransactionType;
    /**
     * Fallback URL shown when the indexing step takes too long.
     */
    indexingFallbackUrl?: string;
    /**
     * Low-cardinality analytics metadata for transaction lifecycle events.
     */
    analytics?: ITransactionDialogAnalytics;
    /**
     * Whether what is confirmed needs caution, shown by the primary action.
     */
    hasWarning?: boolean;
    /**
     * When true, the cancel button in the dialog footer is permanently disabled.
     */
    disableCancel?: boolean;
}

export interface ITransactionDialogCompletion {
    /**
     * Label for the action shown once the caller marks the flow complete.
     */
    label: string;
    /**
     * Optional static destination for the completion action.
     */
    href?: string;
    /**
     * Optional action for the completion button.
     */
    onClick?: () => void;
}

export interface ITransactionDialogCustomProps<
    TCustomStepId extends string = string,
> {
    /**
     * Caller-driven transaction flow. Custom callers own step states, transitions, lifecycle
     * analytics, and network switching around each wallet action.
     */
    mode: 'custom';
    /**
     * Title of the dialog.
     */
    title: string;
    /**
     * Description of the dialog.
     */
    description: string;
    /**
     * Label for the primary action when the active step has no state-specific label.
     */
    submitLabel: string;
    /**
     * Caller-owned custom steps rendered by the shared transaction presentation.
     */
    customSteps: ITransactionDialogStep<TCustomStepId>[];
    /**
     * Stepper utilities for the transaction state.
     */
    stepper: IUseStepperReturn<
        ITransactionDialogStepMeta,
        TCustomStepId | TransactionDialogStep
    >;
    /**
     * Information about the stepper in the current transaction dialog.
     */
    transactionInfo?: ITransactionInfo;
    /**
     * Network shown by the shared alert. Custom callers must wrap each wallet action with their
     * own network-switch guard.
     */
    network?: Network;
    /**
     * Whether to render the step status tracker. Defaults to true.
     */
    showStatus?: boolean;
    /**
     * Whether the step status tracker comes before the children.
     * @default true
     */
    statusBeforeChildren?: boolean;
    /**
     * Children rendered next to the stepper.
     */
    children?: ReactNode;
    /**
     * Explicit caller-owned terminal state.
     */
    isComplete: boolean;
    /**
     * Action shown when the caller marks the flow complete.
     */
    completion?: ITransactionDialogCompletion;
    /**
     * Whether what is confirmed needs caution, shown by the primary action.
     */
    hasWarning?: boolean;
    /**
     * Type of the transaction to opt custom flows into the shared indexing step.
     */
    transactionType?: TransactionType;
    /**
     * Verified transaction hash that should be tracked by the shared indexing step.
     */
    transactionHash?: Hex;
    /**
     * Fallback URL shown when the indexing step takes too long.
     */
    indexingFallbackUrl?: string;
    /**
     * Callback fired exactly once when the backend reports the transaction as indexed.
     */
    onIndexed?: (result: { slug?: string }) => void;
    /**
     * Disables the primary action while caller-owned gates are unresolved.
     */
    primaryActionDisabled?: boolean;
    /**
     * Warns that a transaction sent to the wallet is not confirmed yet.
     */
    showConfirmWarning?: boolean;
    /**
     * Disables dismissal while caller-owned work is pending.
     */
    disableCancel?: boolean;
    /**
     * Label of the dismissal action, "Close" by default.
     */
    dismissLabel?: string;
    /**
     * Scoped dismissal handler supplied by the owning dialog. It must close only that dialog
     * location rather than clearing the entire dialog stack.
     */
    onDismiss: () => void;
}
