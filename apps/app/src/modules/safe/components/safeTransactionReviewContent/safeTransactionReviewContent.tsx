'use client';

import {
    AddressOutput,
    AlertCard,
    AlertInline,
    addressUtils,
    ChainEntityType,
    Collapsible,
    Link as KitLink,
    Tag,
} from '@aragon/gov-ui-kit';
import {
    getMultiSendCallOnlyDeployments,
    getMultiSendDeployments,
} from '@safe-global/safe-deployments';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { Hex } from 'viem';
import { usePublicClient, useReadContract } from 'wagmi';
import { smartContractService } from '@/modules/governance/api/smartContractService';
import type { Network } from '@/shared/api/daoService';
import type { ISafeMultisigTransaction } from '@/shared/api/safeService';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import { safeCalldataUtils } from '../../utils/safeCalldataUtils';
import {
    type ISafeCall,
    maxSafeBatchDepth,
    SafeBatchStatus,
    SafeHashVerification,
    safeTransactionEnvelopeUtils,
} from '../../utils/safeTransactionEnvelopeUtils';

export interface ISafeTransactionReviewContentProps {
    /**
     * Transaction the owner is asked to authorise, as reported by the Safe transaction service.
     */
    transaction: ISafeMultisigTransaction;
    /**
     * Address of the Safe the transaction belongs to.
     */
    safeAddress: string;
    /**
     * Network the Safe is deployed on.
     */
    network: Network;
    /**
     * Service-reported version, when available, checked against the onchain version.
     */
    safeVersion?: string | null;
    /**
     * Narrow description of what the reviewed payload is intended to do.
     */
    intent?: string;
    /**
     * What confirming will cost the owner in wallet interactions, when the caller knows. Rendered
     * in the compact summary above the optional technical details.
     */
    costNote?: string;
    /**
     * Reports whether the payload is misdescribed — a hard-refusal state — so the surface owning
     * the confirmation action can disable it. Fired whenever the verdict changes; a review-only
     * viewer omits it. The verdict is one-way input to the caller: this component never renders an
     * action of its own.
     */
    onGateChange?: (isPayloadMisdescribed: boolean) => void;
}

interface IReviewedCall {
    /**
     * Call as carried by the transaction.
     */
    call: ISafeCall;
    /**
     * Nesting level, 0 for the transaction itself.
     */
    depth: number;
}

const translationKey = 'app.safe.safeTransactionReviewDialog';

/**
 * `VERSION()` is a plain string getter present on every Safe singleton from 1.0.0 onward.
 */
const safeVersionAbi = [
    {
        inputs: [],
        name: 'VERSION',
        outputs: [{ type: 'string' }],
        stateMutability: 'view',
        type: 'function',
    },
] as const;

/**
 * The transaction service reports L2 singletons as `1.4.1+L2` while the contract's own `VERSION()`
 * returns the bare `1.4.1`, so a strict comparison would refuse signing on every L2 Safe. Only the
 * semver core selects the EIP-712 domain, so only the core is compared.
 */
const semverCore = (version: string): string => version.split('+')[0];

/**
 * Flattens a transaction into the calls it actually executes, depth first, and reports whether the
 * list is the whole story. A batch whose packed calls do not add up yields the prefix that did
 * unpack, and the caller is told so — a decoded prefix is not a reviewed transaction.
 */
const collectCalls = (
    call: ISafeCall,
    depth = 0,
): { calls: IReviewedCall[]; isComplete: boolean } => {
    const { status, calls: innerCalls } =
        safeTransactionEnvelopeUtils.inspectBatch(call.data);

    if (status === SafeBatchStatus.NOT_A_BATCH) {
        return { calls: [{ call, depth }], isComplete: true };
    }

    if (status === SafeBatchStatus.UNRECOGNIZED) {
        return { calls: [{ call, depth }], isComplete: false };
    }

    // The cap bounds a hostile payload. Stopping short is not a complete review either.
    if (depth >= maxSafeBatchDepth) {
        return { calls: [{ call, depth }], isComplete: false };
    }

    const collected = innerCalls.map((innerCall) =>
        collectCalls(innerCall, depth + 1),
    );

    return {
        calls: [{ call, depth }, ...collected.flatMap((entry) => entry.calls)],
        isComplete:
            status === SafeBatchStatus.COMPLETE &&
            collected.every((entry) => entry.isComplete),
    };
};

/**
 * Every MultiSend and MultiSendCallOnly deployment of `safe-deployments` for Safe 1.3.0, 1.4.1 and 1.5.0 (canonical,
 * eip155 and zkSync), lowercased for comparison. The protocol kit batches through whichever deployment the registry
 * lists first for a chain, which is not always the canonical one (e.g. eip155 on Sepolia), so a batch the app built
 * itself must not be reported as an unrecognised delegate target.
 */
const knownDelegateTargets = new Set(
    ['1.3.0', '1.4.1', '1.5.0'].flatMap((version) =>
        [getMultiSendDeployments, getMultiSendCallOnlyDeployments].flatMap(
            (getDeployments) =>
                Object.values(
                    getDeployments({ version })?.deployments ?? {},
                ).map(({ address }) => address.toLowerCase()),
        ),
    ),
);

/**
 * The reviewable payload of a Safe transaction: its fields, the device-comparison hashes, every
 * call it executes, and the refusal/disclosure gates that decide whether it can be signed at all.
 *
 * Shared by the actionless account-queue viewer and the proposal transaction dialog so both show
 * one review surface. The confirmation action lives with whoever owns the flow; this component
 * only reports the misdescription verdict through `onGateChange`.
 */
export const SafeTransactionReviewContent: React.FC<
    ISafeTransactionReviewContentProps
> = (props) => {
    const {
        transaction,
        safeAddress,
        network,
        safeVersion,
        intent,
        costNote,
        onGateChange,
    } = props;
    const { t } = useTranslations();
    const { buildEntityUrl } = useDaoChain({ network });
    const [detailsOpen, setDetailsOpen] = useState(false);

    const envelope = safeTransactionEnvelopeUtils.getEnvelope(transaction);

    /**
     * The EIP-712 domain depends on the Safe's version, so whoever supplies the version chooses
     * which domain the hashes are computed under. Taking it from the same backend that supplied
     * the envelope and the reported hash makes a match a statement about one source's internal
     * consistency; reading `VERSION()` from the Safe removes that input from the trusted set (W11).
     *
     * The backend value is never a fallback. While this read is outstanding or failed the version
     * is simply unknown, which withholds the device pair exactly as a pre-1.3.0 Safe already does
     * - a hash computed under a domain the Safe never used fails against the device and teaches
     * signers to ignore mismatches.
     */
    const { data: chainVersion, isPending: isVersionPending } = useReadContract(
        {
            abi: safeVersionAbi,
            address: safeAddress as Hex,
            functionName: 'VERSION',
            chainId: networkDefinitions[network].id,
        },
    );
    const {
        verification,
        safeTxHash: computedHash,
        domainHash,
        messageHash,
    } = safeTransactionEnvelopeUtils.getVerificationHashes({
        transaction,
        safeAddress,
        safeVersion: chainVersion ?? null,
        chainId: BigInt(networkDefinitions[network].id),
    });

    /**
     * Two sources disagreeing about what the Safe is means the dialog cannot describe the payload
     * correctly, so this is the misdescription class rather than the uncertainty class: refuse and
     * show both values. An absent backend version is not a disagreement.
     */
    const isVersionMismatch =
        chainVersion != null &&
        safeVersion != null &&
        semverCore(chainVersion) !== semverCore(safeVersion);

    const { calls, isComplete } = collectCalls(
        safeTransactionEnvelopeUtils.getCall(transaction),
    );

    // Decoding is a readability aid, never an authorisation check - and the reason is stronger than
    // "a decode can fail": this decode is an Aragon backend call, so the friendly labels arrive
    // from the same trust domain as the envelope they describe. A backend that served a malicious
    // envelope can label it a benign transfer. The raw `to`/`value`/`data` below are unpacked
    // locally and are what a signer must actually check. Decoding offline from a bundled selector
    // set is W12; until then this stays a convenience, and the copy says so.
    const { data: decodedActions } = useQuery({
        queryKey: ['SAFE_TRANSACTION_DECODE', network, transaction.safeTxHash],
        queryFn: () =>
            smartContractService.decodeTransactionsLight({
                urlParams: { network },
                body: calls.map(({ call }) => ({
                    to: call.to,
                    value: call.value.toString(),
                    data: call.data ?? '0x',
                })),
            }),
    });

    /**
     * Decoded actions are matched to calls by position, so a response of a different length cannot
     * be trusted to line up: labelling call N with call M's function inside a consent surface is
     * worse than labelling nothing. Mirrors the raw-calldata downgrade in
     * `transactionExecutionUtils.resolveActions`.
     */
    const decoded =
        decodedActions?.length === calls.length ? decodedActions : undefined;

    /**
     * Local decode first (W12). The remote decode arrives from the same backend as the envelope it
     * describes, so a backend that served a malicious payload can also label it benignly; a
     * bundled governance selector set removes that input for the calls Aragon actually originates.
     * The remote answer is kept only for selectors outside that set, where it is strictly more
     * than nothing and the copy already frames decoding as a convenience.
     */
    const localNames = calls.map(({ call }) =>
        safeCalldataUtils.decodeFunctionName(call.data),
    );

    /**
     * Two decoders naming different functions for the same bytes means the label above the
     * calldata is wrong in one of them, and nothing here can say which. That is the
     * misdescription class, so it refuses rather than picking a winner.
     */
    const hasDecoderDisagreement = localNames.some((localName, index) =>
        safeCalldataUtils.disagrees(
            localName,
            decoded?.[index]?.inputData?.function,
        ),
    );

    /**
     * A delegate call runs in the Safe's own context: it can rewrite owners, threshold and the
     * singleton the Safe delegates to. Batching is the only reason an ordinary Aragon transaction
     * uses one, so a target that is not a canonical MultiSend deserves saying out loud - and this
     * needs no network read, so it holds for every call at every depth of the batch.
     */
    const delegateCalls = calls.filter(({ call }) => call.operation === 1);
    const hasUnrecognisedDelegateTarget = delegateCalls.some(
        ({ call }) => !knownDelegateTargets.has(call.to.toLowerCase()),
    );

    /**
     * The sharper case, and the one that needs the chain: a delegate call to an address holding no
     * code succeeds and runs nothing. The Safe consumes the nonce, emits `ExecutionSuccess`, and
     * the call listed below never happens.
     *
     * Read for EVERY delegate target in the batch, not just the outer one. MultiSend's inner
     * `delegatecall` to a codeless address also returns success, so the batch continues and its
     * siblings run.
     */
    const delegateTargets = [
        ...new Set(
            calls
                .filter(({ call }) => call.operation === 1)
                .map(({ call }) => call.to.toLowerCase()),
        ),
    ];
    const publicClient = usePublicClient({
        chainId: networkDefinitions[network].id,
    });
    const {
        data: codelessTargets,
        isSuccess: isDelegateCodeKnown,
        isError: isDelegateCodeUnavailable,
    } = useQuery({
        queryKey: [
            'SAFE_DELEGATE_TARGET_CODE',
            networkDefinitions[network].id,
            delegateTargets,
        ],
        queryFn: async () => {
            const codes = await Promise.all(
                delegateTargets.map((address) =>
                    publicClient?.getCode({ address: address as Hex }),
                ),
            );

            return delegateTargets.filter(
                (_, index) => (codes[index] ?? '0x') === '0x',
            );
        },
        enabled: delegateTargets.length > 0 && publicClient != null,
    });

    const hasCodelessTarget = (codelessTargets?.length ?? 0) > 0;

    /**
     * Until that read answers, a codeless target is indistinguishable from a legitimate one, so a
     * delegate call is refused while it is outstanding and if it fails outright. Failure is treated
     * the same way rather than optimistically: the whole batch's effect hangs on this answer.
     */
    const isDelegateTargetUnresolved =
        delegateTargets.length > 0 &&
        (!isDelegateCodeKnown || isDelegateCodeUnavailable);
    const isHashMismatch = verification === SafeHashVerification.MISMATCH;

    /**
     * With a gas price above zero the Safe pays for its own execution, whatever its calls do: the
     * refund goes to the refund receiver, or to whoever executes, in the gas token. The fields
     * sit in the collapsed details, so the refund is said out loud. Disclosed rather than refused,
     * as relayed transactions use it legitimately.
     */
    const hasGasRefund = !/^0+$/.test(envelope.gasPrice);

    /**
     * Refused rather than disclosed, because in these states what this surface *says* is wrong, not
     * merely incomplete. An unverifiable hash and an undecodable call stay signable on purpose:
     * both are honest about themselves and a gate there would lock owners out of legitimately
     * exotic payloads.
     */
    const isPayloadMisdescribed =
        isHashMismatch ||
        !isComplete ||
        hasCodelessTarget ||
        isDelegateTargetUnresolved ||
        isVersionMismatch ||
        hasDecoderDisagreement;

    useEffect(() => {
        onGateChange?.(isPayloadMisdescribed);
    }, [isPayloadMisdescribed, onGateChange]);

    return (
        <>
            {intent != null && (
                <p className="pb-group type-body-compact--transaction-review text-surface-secondary">
                    {intent}
                </p>
            )}
            {isHashMismatch && (
                <AlertInline
                    message={t(`${translationKey}.hashMismatch`)}
                    variant="critical"
                />
            )}
            {isVersionMismatch && (
                <AlertInline
                    message={t(`${translationKey}.versionMismatch`, {
                        chainVersion,
                        reportedVersion: safeVersion,
                    })}
                    variant="critical"
                />
            )}
            {hasDecoderDisagreement && (
                <AlertInline
                    message={t(`${translationKey}.decoderDisagreement`)}
                    variant="critical"
                />
            )}
            {/* While the version read is in flight the hash is not unverifiable, it is
                unchecked - and this alert is one signers are being taught to take seriously,
                so it must not appear and then retract a moment later. A resolved unknown
                (failed read, or a Safe whose version cannot produce the hashes) still shows
                it. */}
            {verification === SafeHashVerification.UNVERIFIABLE &&
                !isVersionPending && (
                    <AlertInline
                        message={t(`${translationKey}.hashUnverifiable`)}
                        variant="warning"
                    />
                )}
            {!isComplete && (
                <AlertInline
                    message={t(`${translationKey}.incompleteBatch`)}
                    variant="critical"
                />
            )}
            {isDelegateTargetUnresolved && (
                <AlertInline
                    message={t(`${translationKey}.delegateTargetUnresolved`)}
                    variant="warning"
                />
            )}
            {hasCodelessTarget && (
                <AlertInline
                    message={t(`${translationKey}.codelessDelegateCall`)}
                    variant="critical"
                />
            )}
            {hasUnrecognisedDelegateTarget && !hasCodelessTarget && (
                <AlertInline
                    message={t(`${translationKey}.unrecognisedDelegateCall`)}
                    variant="warning"
                />
            )}
            {hasGasRefund && (
                <AlertInline
                    message={t(`${translationKey}.gasRefund`)}
                    variant="warning"
                />
            )}
            <dl className="flex flex-col gap-related pt-group">
                <div className="flex flex-row items-center justify-between gap-group">
                    <dt className="type-supporting--framework-leading text-surface-secondary">
                        {t(`${translationKey}.fields.safe`)}
                    </dt>
                    <dd className="type-body-compact--transaction-review text-surface-primary">
                        <AddressOutput
                            address={safeAddress}
                            href={buildEntityUrl({
                                type: ChainEntityType.ADDRESS,
                                id: safeAddress,
                            })}
                            isExternal={true}
                        />
                    </dd>
                </div>
                <SafeTransactionReviewRow
                    label={t(`${translationKey}.fields.network`)}
                    value={networkDefinitions[network].name}
                />
            </dl>
            {costNote != null && (
                <p className="pt-related type-body-compact--transaction-review text-surface-secondary">
                    {costNote}
                </p>
            )}
            <AlertCard
                className="mt-group"
                message={t(`${translationKey}.verificationRecommendation`)}
                variant="info"
            />
            <div className="mt-group flex flex-col gap-related rounded-xl bg-surface-secondary p-inset-surface-flat--fixed-16">
                <Collapsible
                    buttonLabelClosed={t(
                        `${translationKey}.detailsToggle.closed`,
                    )}
                    buttonLabelOpened={t(
                        `${translationKey}.detailsToggle.opened`,
                    )}
                    className={
                        detailsOpen ? undefined : '[&>div:last-child]:mt-0'
                    }
                    collapsedPixels={0}
                    isOpen={detailsOpen}
                    onToggle={setDetailsOpen}
                >
                    <div
                        className="flex flex-col gap-related"
                        inert={!detailsOpen}
                    >
                        <dl className="flex flex-col gap-related">
                            <SafeTransactionReviewRow
                                label={t(`${translationKey}.fields.nonce`)}
                                value={envelope.nonce}
                            />
                            <SafeTransactionReviewRow
                                label={t(`${translationKey}.fields.safeTxGas`)}
                                value={envelope.safeTxGas}
                            />
                            <SafeTransactionReviewRow
                                label={t(`${translationKey}.fields.baseGas`)}
                                value={envelope.baseGas}
                            />
                            <SafeTransactionReviewRow
                                label={t(`${translationKey}.fields.gasPrice`)}
                                value={envelope.gasPrice}
                            />
                            <SafeTransactionReviewRow
                                label={t(`${translationKey}.fields.gasToken`)}
                                value={addressUtils.truncateAddress(
                                    envelope.gasToken,
                                )}
                            />
                            <SafeTransactionReviewRow
                                label={t(
                                    `${translationKey}.fields.refundReceiver`,
                                )}
                                value={addressUtils.truncateAddress(
                                    envelope.refundReceiver,
                                )}
                            />
                        </dl>
                        {/*
                         * The values a signer compares somewhere this app does not control: the domain and
                         * message hashes against the hardware wallet's screen, the safeTxHash against an
                         * independent tool. Rendered in full and selectable - a truncated hash is
                         * checkable only at its ends, which is exactly where a grinding attacker makes it
                         * match. Deliberately never labelled verified: a self-consistent malicious payload
                         * produces hashes that match the device perfectly.
                         */}
                        <p className="type-supporting--compact-detail text-surface-secondary">
                            {t(`${translationKey}.hashComparison`)}
                        </p>
                        {/* Only once the version is known: while the read is in flight the pair is
                         * missing because nothing has been derived yet, not because this Safe cannot
                         * derive it, and the same suppression applies to `hashUnverifiable`. */}
                        {!isVersionPending &&
                            (domainHash == null || messageHash == null) && (
                                <p className="type-supporting--compact-detail text-surface-secondary">
                                    {t(
                                        `${translationKey}.hashComparisonPartial`,
                                    )}
                                </p>
                            )}
                        <dl className="flex flex-col gap-related--fixed-8">
                            {domainHash != null && messageHash != null && (
                                <>
                                    <SafeTransactionReviewHash
                                        label={t(
                                            `${translationKey}.fields.domainHash`,
                                        )}
                                        value={domainHash}
                                    />
                                    <SafeTransactionReviewHash
                                        label={t(
                                            `${translationKey}.fields.messageHash`,
                                        )}
                                        value={messageHash}
                                    />
                                </>
                            )}
                            {/* The label has to say which source the value came from. When local
                             * recomputation failed, falling back to the service's hash under the
                             * same label turns the one locally-derived value on screen into a
                             * backend echo. */}
                            <SafeTransactionReviewHash
                                label={t(
                                    `${translationKey}.fields.${computedHash != null ? 'safeTxHash' : 'reportedSafeTxHash'}`,
                                )}
                                value={computedHash ?? transaction.safeTxHash}
                            />
                        </dl>
                        {/* The tool is named, not generic: an unnamed "external tool" leaves a signer to
                         * pick one, and a tool that fetches from the same service the app does would
                         * make the comparison pass by construction. */}
                        <div className="type-supporting--compact-detail text-surface-secondary">
                            {t(`${translationKey}.hashTool`)}{' '}
                            <KitLink
                                href="https://github.com/Cyfrin/safe-hash-rs"
                                isExternal={true}
                                showUrl={false}
                                textClassName="type-supporting--compact-detail"
                            >
                                Cyfrin's safe-hash
                            </KitLink>
                            .
                        </div>
                        <ol className="flex flex-col gap-related">
                            {calls.map(({ call, depth }, index) => (
                                <li
                                    className="flex flex-col gap-tight border-t border-surface-secondary pt-inset-item-flat"
                                    // Position identifies a call: the same target can legitimately appear
                                    // more than once in a batch.
                                    key={`${index.toString()}-${call.to}`}
                                    style={{
                                        marginLeft: `${(depth * 12).toString()}px`,
                                    }}
                                >
                                    <div className="flex flex-row items-center gap-related--fixed-8">
                                        <Tag
                                            label={t(
                                                `${translationKey}.operation.${call.operation === 1 ? 'delegateCall' : 'call'}`,
                                            )}
                                            variant={
                                                call.operation === 1
                                                    ? 'critical'
                                                    : 'info'
                                            }
                                        />
                                        <span className="truncate type-supporting--framework-leading text-surface-primary">
                                            {/* Local decode wins; a blank remote type is the service
                                             * saying it could not decode, not a name. */}
                                            {localNames[index] ||
                                                decoded?.[index]?.inputData
                                                    ?.function ||
                                                decoded?.[index]?.type ||
                                                t(
                                                    `${translationKey}.unknownAction`,
                                                )}
                                        </span>
                                    </div>
                                    {call.operation === 1 &&
                                        codelessTargets?.includes(
                                            call.to.toLowerCase(),
                                        ) === true && (
                                            <AlertInline
                                                message={t(
                                                    `${translationKey}.callRunsNothing`,
                                                )}
                                                variant="critical"
                                            />
                                        )}
                                    <span className="type-supporting--compact-detail text-surface-secondary">
                                        {t(`${translationKey}.callTarget`, {
                                            target: addressUtils.truncateAddress(
                                                call.to,
                                            ),
                                            value: call.value.toString(),
                                        })}
                                    </span>
                                    <span className="type-caption--unstepped type-mono break-all text-surface-secondary">
                                        {call.data ?? '0x'}
                                    </span>
                                </li>
                            ))}
                        </ol>
                    </div>
                </Collapsible>
            </div>
        </>
    );
};

const SafeTransactionReviewRow: React.FC<{
    label: string;
    value: string;
}> = (props) => {
    const { label, value } = props;

    return (
        <div className="flex flex-row items-center justify-between gap-group">
            <dt className="type-supporting--framework-leading text-surface-secondary">
                {label}
            </dt>
            <dd className="truncate type-body-compact--transaction-review text-surface-primary">
                {value}
            </dd>
        </div>
    );
};

/**
 * A hash a signer must compare against a device, so it renders in full and stays selectable.
 * `break-all` rather than `truncate`: a partially shown hash is a hash that cannot be checked,
 * and the first and last characters matching is the exact weakness an attacker exploits.
 */
const SafeTransactionReviewHash: React.FC<{
    label: string;
    value: string;
}> = (props) => {
    const { label, value } = props;

    return (
        <div className="flex flex-col gap-tight">
            <dt className="type-supporting--framework-leading text-surface-secondary">
                {label}
            </dt>
            <dd className="type-caption--unstepped type-mono break-all text-surface-primary">
                {value}
            </dd>
        </div>
    );
};
