import classNames from 'classnames';
import {
    type ClipboardEvent,
    type PointerEvent as ReactPointerEvent,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
} from 'react';
import type { CoreCopy } from '../../assets';
import { useCopy } from '../../hooks';
import { addressUtils } from '../../utils';
import {
    checkLabel,
    formatAddressText,
    formatShortAddress,
    warnDroppedOverride,
} from '../addressResolution/addressLabelUtils';
import { AddressNetworkContext } from '../addressResolution/addressNetworkProvider';
import { AddressEditContext } from '../addressResolution/addressResolutionProvider';
import { useResolveAddress } from '../addressResolution/useResolveAddress';
import { Button } from '../button';
import { Clipboard } from '../clipboard';
import { useGukCoreContext } from '../gukCoreProvider';
import { Icon, IconType } from '../icon';
import { Link } from '../link';
import { StateSkeletonBar } from '../states';
import { Tooltip } from '../tooltip';
import { AddressChip } from './addressChip';
import { AddressDisplayBoundaryContext } from './addressDisplayBoundary';
import { InteractiveAncestorContext } from './interactiveAncestorContext';

export interface IAddressOutputProps {
    /**
     * Address to display, always the source of truth of the component. The copied value, and the one in the popover, is this address
     * in its EIP-55 checksummed format, regardless of the label rendered.
     */
    address: string;
    /**
     * Optional override of the name, for an entity's own fixed name (a token symbol, a DAO's ENS name, a contract
     * name). Leave it unset normally: the name then comes from the `AddressResolutionProvider`, or the truncated address
     * shows. An override wins only if it passes the checks of a saved name (safe to show, not looking like an address);
     * otherwise the resolved name shows.
     */
    label?: string;
    /**
     * Network of the address, to look up names saved for one network. Defaults to the one of the nearest
     * `AddressNetworkProvider`.
     */
    chainId?: number;
    /**
     * Shows the name as plain text, for lists, tables and titles that have no room for a chip or buttons: no chip and no
     * copy button. The popover stays: on the name, its warnings, and on a raw address, to name it. A name from another
     * workspace reads `<workspace> › <name>`.
     * @default false
     */
    text?: boolean;
    /**
     * Renders the full checksummed address instead of the truncated one. Ignored when a name shows.
     * @default false
     */
    showCompleteAddress?: boolean;
    /**
     * URL the label links to, typically a block explorer. A link has no inline copy button by default: the address is
     * copied from the popover, which opens on hover while a tap follows the link. An explicit `copy` shows a primary one.
     */
    href?: string;
    /**
     * Whether the `href` link is external (opens in a new tab with an arrow icon). Set to false for in-app navigation.
     * @default true
     */
    isExternal?: boolean;
    /**
     * Renders an inline copy control that copies the full checksummed address. It controls only that button. Selecting
     * the name and copying also adds the address, but only for a selection inside one `AddressOutput`. Defaults to
     * `false` for a link (`href`), in `text` mode and when `hasInteractiveAncestor` is set, since a copy button cannot
     * nest inside another interactive element.
     * @default true
     */
    copy?: boolean;
    /**
     * Shows the popover on hover, keyboard focus and tap: the name with its source and warnings, the full address with
     * its copy button and, for an unnamed address, the button that names it. Set it to false where the name is given
     * or fixed, such as a connected wallet: that turns off the popover and everything in it. Its trigger has a dotted
     * underline and no cursor of its own: the browser default, the pointer on a link (`href`) and in a `DataList.Item`
     * that is a link or a button. Keyboard focus and tap
     * fall away when `hasInteractiveAncestor` is set, leaving the hover.
     * @default true
     */
    popover?: boolean;
    /**
     * Set by containers that are themselves interactive, such as a link, a button or a clickable row. The popover then
     * hangs off a non-focusable trigger and the copy control defaults away, so the component never nests an
     * interactive control inside another one, adds a tab stop, or competes for the container's click. Defaults to the
     * nearest `InteractiveAncestorContext` value, so wrapper components can set it once for a whole subtree.
     * @default false
     */
    hasInteractiveAncestor?: boolean;
    /**
     * Shows the address only, never a name, for an entity whose own name the caller shows next to it (a DAO card, a
     * gauge). No name is looked up, and `label` is ignored. The popover keeps the full address and its copy button, with
     * no name and no button to name it. Under `AddressDisplayBoundary` it shows the full address alone. `copy`, `popover`
     * and `href` work as usual.
     * @default false
     */
    addressOnly?: boolean;
    /**
     * Additional class names for the component root.
     */
    className?: string;
}

type WarningCode =
    | 'looks-like-address'
    | 'invalid-label'
    | 'address-like-name'
    | 'same-name-as-yours'
    | 'other-network';

const warningTextKey = {
    'looks-like-address': 'looksLikeAddress',
    'invalid-label': 'invalidLabel',
    'address-like-name': 'addressLikeName',
    'same-name-as-yours': 'sameNameAsYours',
    'other-network': 'otherNetwork',
} as const;

/**
 * An override passes the checks of a saved name: safe to show, and not looking like an address. One that fails is
 * ignored, so the resolved name shows instead.
 */
const checkOverride = (label?: string): { label: string; warnings: WarningCode[] } | undefined => {
    if (label == null) {
        return undefined;
    }

    const result = checkLabel({ label });

    if (!result.ok) {
        warnDroppedOverride('AddressOutput', 'label', label);
    }

    return result.ok ? { label, warnings: result.warnings } : undefined;
};

// `same-name-as-yours` is the one that matters most when a name is not yours, so it comes first.
const sortWarnings = (warnings: WarningCode[]) =>
    [...warnings].sort((a, b) => Number(b === 'same-name-as-yours') - Number(a === 'same-name-as-yours'));

// One icon for each warning, each with its text as name and title.
const WarningIcons: React.FC<{ warnings: WarningCode[]; texts: CoreCopy['addressOutput'] }> = ({ warnings, texts }) =>
    sortWarnings(warnings).map((warning) => (
        <span
            aria-label={texts[warningTextKey[warning]]}
            className="inline-flex shrink-0 text-warning-primary"
            key={warning}
            role="img"
            title={texts[warningTextKey[warning]]}
        >
            <Icon icon={IconType.WARNING} size="sm" />
        </span>
    ));

// The tooltip's own look is dark and tight; the popover takes the card of the dropdown instead, its arrow included.
const popoverClassName = classNames(
    'w-102 !items-stretch !rounded-xl border border-surface-default !bg-surface-primary !p-inset-tight--fixed-8 !type-body-compact--unstepped',
    '!break-normal !text-surface-primary !shadow-surface-sm [&>span>svg]:fill-(--guk-bg-surface-primary)',
);

// The full address on one line, as it is, in 12px: it fits the card. It never wraps; a narrower screen scrolls it
// sideways.
const PopoverAddress: React.FC<{ address: string }> = ({ address }) => (
    <span
        // biome-ignore lint/plugin/noPrimitiveTypography: 12px at every width, added with the address book after the migration; no role assigned yet
        className="min-w-0 flex-1 overflow-x-auto rounded-lg bg-surface-secondary px-related--fixed-10 py-inset-tight--fixed-8 font-mono text-xs leading-normal whitespace-nowrap text-surface-secondary"
    >
        {address}
    </span>
);

// The icon before a warning text: an item of its own, centred on the text block next to it, whatever its lines.
const WarningLineIcon: React.FC = () => <Icon className="shrink-0" icon={IconType.WARNING} size="sm" />;

// A warning where the user signs: text with its icon, on the warning colour, so it stands out from the name.
const SigningWarning: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <span
        // biome-ignore lint/plugin/noPrimitiveTypography: 12px at every width, added with the address book after the migration; no role assigned yet
        className="flex items-center gap-tight--fixed-6 rounded-md bg-warning-subtle px-inset-tight--fixed-6 py-inset-tight text-xs text-warning-primary"
    >
        <WarningLineIcon />
        <span className="min-w-0 grow">{children}</span>
    </span>
);

// A name that looks like an address loses its start, never its end: the domain (`.eth`) always shows.
const EndKeptName: React.FC<{ name: string; ref: React.Ref<HTMLElement> }> = ({ name, ref }) => {
    const dot = name.lastIndexOf('.');
    const [start, end] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];

    return (
        <bdi className="flex min-w-0" dir="ltr" ref={ref}>
            {/* Right to left, so the ellipsis falls at the start; the text inside keeps its own order. */}
            <span className="truncate" dir="rtl">
                <bdi dir="ltr">{start}</bdi>
            </span>
            <span className="shrink-0">{end}</span>
        </bdi>
    );
};

const PopoverCopy: React.FC<{ value: string }> = ({ value }) => {
    const { isCopied, handleCopy } = useCopy();
    const { copy } = useGukCoreContext();
    const label = isCopied ? copy.addressOutput.copied : copy.addressOutput.copyAddress;

    return (
        <Button
            aria-label={label}
            className="shrink-0"
            iconLeft={isCopied ? IconType.CHECKMARK : IconType.COPY}
            onClick={() => void handleCopy(value)}
            size="sm"
            title={label}
            variant="tertiary"
        />
    );
};

const AddressOutputInline: React.FC<IAddressOutputProps> = (props) => {
    const inheritedInteractiveAncestor = useContext(InteractiveAncestorContext);
    const contextChainId = useContext(AddressNetworkContext);
    const onEdit = useContext(AddressEditContext);
    const { copy: copyTexts } = useGukCoreContext();
    const texts = copyTexts.addressOutput;

    const {
        address,
        label,
        chainId,
        text = false,
        showCompleteAddress = false,
        href,
        isExternal = true,
        hasInteractiveAncestor = inheritedInteractiveAncestor,
        copy = !hasInteractiveAncestor && !text && !href,
        popover = true,
        addressOnly = false,
        className,
    } = props;

    // With `addressOnly` there is no name to look up.
    const resolved = useResolveAddress(addressOnly ? undefined : address, chainId);
    const isLink = href != null && href.length > 0;
    const isValidAddress = addressUtils.isAddress(address);

    const override = checkOverride(addressOnly ? undefined : label);
    const hasLabelProp = override != null;
    const resolvedLabel = hasLabelProp ? undefined : resolved.label;
    const hasName = hasLabelProp || resolvedLabel != null;
    const warnings = override?.warnings ?? resolved.warnings;

    // A link label and an interactive container both rule out a focusable trigger of our own.
    const usePassiveTrigger = isLink || hasInteractiveAncestor;

    const [isOpen, setIsOpen] = useState(false);

    const isPinnedRef = useRef(false);

    const triggerRef = useRef<HTMLElement | null>(null);
    const rootRef = useRef<HTMLSpanElement>(null);
    const labelRef = useRef<HTMLElement>(null);

    const setTriggerRef = useCallback((element: HTMLElement | null) => {
        triggerRef.current = element;
    }, []);

    const close = useCallback(() => {
        isPinnedRef.current = false;
        setIsOpen(false);
    }, []);

    const handleOpenChange = useCallback((open: boolean) => {
        if (!open && isPinnedRef.current) {
            return;
        }

        setIsOpen(open);
    }, []);

    // Radix ignores touch pointers on its tooltip trigger, so tap-to-open is driven through the controlled open state.
    const handlePointerDown = (event: ReactPointerEvent<HTMLElement>) => {
        if (event.pointerType !== 'touch') {
            return;
        }

        // A tap belongs to the link label or to the surrounding container, never to the popover. The tooltip already
        // refuses the open that the tap-induced focus asks for, so nothing has to be suppressed here.
        if (usePassiveTrigger) {
            return;
        }

        if (isPinnedRef.current) {
            close();
            return;
        }

        isPinnedRef.current = true;
        setIsOpen(true);
    };

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        const handleOutsidePress = (event: PointerEvent) => {
            const target = event.target as Element;

            // The popover is drawn in a portal: a press inside it, on its copy button for example, is not outside.
            if (!triggerRef.current?.contains(target) && target.closest?.('[data-address-popover]') == null) {
                close();
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                close();
            }
        };

        document.addEventListener('pointerdown', handleOutsidePress);
        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('pointerdown', handleOutsidePress);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen, close]);

    const checksumAddress = isValidAddress ? addressUtils.getChecksum(address) : address;
    const shortAddress = formatShortAddress(address);

    // What the label says: the override, the name as is, or the text form for places with no chip.
    let shownLabel: string | undefined;
    if (override != null) {
        shownLabel = override.label;
    } else if (resolvedLabel != null) {
        shownLabel =
            text && resolved.source != null
                ? formatAddressText({ ...resolved, label: resolvedLabel, source: resolved.source })
                : resolvedLabel;
    }

    const chipName =
        !(hasLabelProp || text) && resolved.source === 'other-workspace' ? resolved.sourceLabel : undefined;

    let content: React.ReactNode;
    if (shownLabel != null) {
        content = (
            <>
                <WarningIcons texts={texts} warnings={warnings} />
                {chipName != null && (
                    <>
                        <span className="sr-only">{texts.sourceOtherWorkspace(chipName)}, </span>
                        <AddressChip name={chipName} />
                    </>
                )}
                {warnings.includes('address-like-name') ? (
                    <EndKeptName name={shownLabel} ref={labelRef} />
                ) : (
                    <bdi className="truncate" ref={labelRef}>
                        {shownLabel}
                    </bdi>
                )}
            </>
        );
    } else {
        content = <span className="truncate">{showCompleteAddress ? checksumAddress : shortAddress}</span>;
    }

    const nameElement = <span className="flex max-w-full min-w-0 items-center gap-x-tight">{content}</span>;

    const labelElement =
        href == null ? (
            nameElement
        ) : (
            <Link className="min-w-0" href={href} isExternal={isExternal}>
                {nameElement}
            </Link>
        );

    // In text mode the popover only exists when there is something to show: a name, or an address to name.
    const hasPopoverInfo = hasName || warnings.length > 0;
    const hasPopover = popover && (!text || hasPopoverInfo || isValidAddress);
    const network = chainId ?? contextChainId;

    // The address always closes the popover, on one line with its copy button. Name, source and warnings come first
    // when there are any; an unnamed address gets a line that says so, with the button that names it.
    const addressRow = (
        <span className="flex items-center gap-tight--fixed-6">
            <PopoverAddress address={checksumAddress} />
            <PopoverCopy value={checksumAddress} />
        </span>
    );

    // Names an unnamed address, or renames one whose name fails the checks. A good name is edited where it was saved.
    const editButton = onEdit != null && isValidAddress && (
        <Button
            aria-label={texts.nameThisAddress}
            className="shrink-0"
            iconLeft={IconType.PEN}
            onClick={() => {
                close();
                onEdit(checksumAddress, network);
            }}
            size="sm"
            title={texts.nameThisAddress}
            variant="tertiary"
        />
    );

    let popoverDetails: React.ReactNode = null;
    if (hasPopoverInfo && isValidAddress) {
        const nameSource = resolvedLabel == null ? undefined : resolved.source;
        // The source of the name, muted: the workspace it comes from, or ENS. Another workspace shows as its chip.
        const sourceText = {
            // The name of the workspace, or the generic text when it has none.
            workspace: resolved.sourceLabel || texts.sourceWorkspace,
            'known-account': resolved.sourceLabel || texts.sourceKnownAccount,
            ens: texts.sourceEns,
        };
        // A name saved for one network says which; one for all networks says nothing.
        const networkText =
            resolved.chainId != null && resolved.chainId !== 0
                ? (resolved.networkLabel ?? texts.unknownNetwork(resolved.chainId))
                : undefined;

        popoverDetails = (
            <>
                {nameSource != null && (
                    <span className="flex flex-col gap-tight--fixed-2 px-inset-tight">
                        <span className="flex items-baseline justify-between gap-related">
                            <bdi className="min-w-0 type-title-item--unstepped type-strong break-words text-surface-primary">
                                {resolvedLabel}
                            </bdi>
                            {networkText != null && (
                                <span
                                    // biome-ignore lint/plugin/noPrimitiveTypography: 12px at every width, added with the address book after the migration; no role assigned yet
                                    className="shrink-0 text-xs text-surface-secondary"
                                >
                                    {networkText}
                                </span>
                            )}
                        </span>
                        <span
                            // biome-ignore lint/plugin/noPrimitiveTypography: 12px at every width, added with the address book after the migration; no role assigned yet
                            className="flex items-center gap-tight--fixed-6 text-xs text-surface-secondary"
                        >
                            {nameSource === 'other-workspace' ? (
                                <>
                                    <span className="sr-only">
                                        {texts.sourceOtherWorkspace(resolved.sourceLabel ?? '')}
                                    </span>
                                    <AddressChip name={resolved.sourceLabel ?? ''} />
                                </>
                            ) : (
                                <bdi>{sourceText[nameSource]}</bdi>
                            )}
                        </span>
                    </span>
                )}
                {/* The warnings stand apart from the name: 20px below it, where the other blocks are 12px apart. */}
                {sortWarnings(warnings).map((warning, index) => (
                    <span
                        className={classNames(
                            // biome-ignore lint/plugin/noPrimitiveTypography: 12px at every width, added with the address book after the migration; no role assigned yet
                            'flex items-center gap-tight--fixed-6 px-inset-tight text-xs text-warning-primary',
                            { 'mt-related--fixed-8': nameSource != null && index === 0 },
                        )}
                        key={warning}
                    >
                        <WarningLineIcon />
                        <span className="min-w-0 grow">{texts[warningTextKey[warning]]}</span>
                        {(warning === 'invalid-label' || warning === 'address-like-name') && editButton}
                    </span>
                ))}
            </>
        );
    } else if (isValidAddress && resolved.isResolved && !addressOnly) {
        popoverDetails = (
            <span className="flex items-center justify-between gap-related--fixed-8 px-inset-tight type-body-compact--component-note text-surface-secondary">
                {texts.unnamedAddress}
                {editButton}
            </span>
        );
    }

    const popoverContent = (
        <span className="flex w-full min-w-0 flex-col gap-related text-left" data-address-popover={true}>
            {popoverDetails}
            {addressRow}
        </span>
    );

    // The name says where the label comes from and what to check, since it replaces the content of the trigger.
    const triggerName =
        resolvedLabel != null
            ? texts.showAddress([
                  ...(resolved.source === 'other-workspace'
                      ? [texts.sourceOtherWorkspace(resolved.sourceLabel ?? '')]
                      : []),
                  resolvedLabel,
                  ...sortWarnings(warnings).map((warning) => `${texts.warning}: ${texts[warningTextKey[warning]]}`),
              ])
            : undefined;
    // A dotted underline tells that the text opens a popover.
    const triggerClassName =
        'underline decoration-(--guk-text-surface-placeholder) decoration-dotted underline-offset-2';

    let output = labelElement;

    if (hasPopover) {
        output = (
            <Tooltip
                // The light card of the kit's dropdown, since the popover holds an action.
                className={popoverClassName}
                content={popoverContent}
                onOpenChange={handleOpenChange}
                open={isOpen}
                triggerAsChild={true}
            >
                {/* No cursor of its own unless the address is a link: the browser default shows. A list row that is a
                 * link or a button lifts the trigger above its overlay, so it can be hovered, and gives it the pointer. */}
                {usePassiveTrigger ? (
                    <span
                        className={classNames(
                            'inline-flex min-w-0 items-center',
                            { 'cursor-pointer': isLink },
                            triggerClassName,
                        )}
                        data-address-trigger={true}
                        onPointerDown={handlePointerDown}
                        ref={setTriggerRef}
                    >
                        {labelElement}
                    </span>
                ) : (
                    <button
                        aria-label={triggerName}
                        className={classNames('inline-flex min-w-0 items-center text-left', triggerClassName)}
                        data-address-trigger={true}
                        onPointerDown={handlePointerDown}
                        ref={setTriggerRef}
                        type="button"
                    >
                        {labelElement}
                    </button>
                )}
            </Tooltip>
        );
    }

    // A name is never copied alone: the full address goes with it.
    // Only for a selection inside this component that touches the label, so no label goes alone. A selection that
    // spans several addresses is left to the browser.
    const handleCopyEvent = (event: ClipboardEvent<HTMLElement>) => {
        const selection = window.getSelection();
        const selected = selection?.toString() ?? '';
        const isInside =
            selection != null &&
            selection.rangeCount > 0 &&
            rootRef.current?.contains(selection.getRangeAt(0).commonAncestorContainer);
        const touchesLabel =
            labelRef.current != null &&
            selection != null &&
            selection.rangeCount > 0 &&
            selection.getRangeAt(0).intersectsNode(labelRef.current);

        if (isInside && touchesLabel && isValidAddress && !selected.includes(checksumAddress)) {
            event.clipboardData.setData('text/plain', `${selected} (${checksumAddress})`);
            event.preventDefault();
        }
    };

    // The copy control matches the label: primary circle on a link, neutral circle on plain text. The root is a span
    // so the component stays valid phrasing content inside paragraphs and headings.
    return (
        <span
            className={classNames('inline-flex max-w-full min-w-0 items-center gap-related--fixed-8', className)}
            onCopy={handleCopyEvent}
            ref={rootRef}
        >
            {copy ? (
                <Clipboard copyValue={checksumAddress} size="sm" variant={isLink ? 'avatar' : 'avatar-neutral'}>
                    {output}
                </Clipboard>
            ) : (
                output
            )}
        </span>
    );
};

/**
 * Decision surface: the name on line 1 and the full address on line 2, always together.
 */
const AddressOutputBoundary: React.FC<IAddressOutputProps> = (props) => {
    const { address, label, chainId, href, isExternal = true, addressOnly = false, className } = props;
    const { copy: copyTexts } = useGukCoreContext();
    const texts = copyTexts.addressOutput;
    const resolved = useResolveAddress(addressOnly ? undefined : address, chainId);

    if (!addressUtils.isAddress(address)) {
        return <span className={classNames('inline-block max-w-full break-all', className)}>{address}</span>;
    }

    const checksumAddress = addressUtils.getChecksum(address);
    // The full address keeps the link the address has anywhere else.
    const isLink = href != null && href.length > 0;
    const fullAddress = (
        <span className="type-body-compact--component-note type-mono break-all">{checksumAddress}</span>
    );
    const addressLine = (
        <Clipboard copyValue={checksumAddress} size="sm" variant={isLink ? 'avatar' : 'avatar-neutral'}>
            {isLink ? (
                <Link className="min-w-0" href={href} isExternal={isExternal}>
                    {fullAddress}
                </Link>
            ) : (
                fullAddress
            )}
        </Clipboard>
    );

    // The caller shows the entity's own name: the full address is all there is to add.
    if (addressOnly) {
        return <span className={classNames('inline-flex max-w-full min-w-0', className)}>{addressLine}</span>;
    }

    const override = checkOverride(label);
    const hasLabelProp = override != null;
    const warnings = override?.warnings ?? resolved.warnings;
    const name = override?.label ?? resolved.label;
    const chipName = !hasLabelProp && resolved.source === 'other-workspace' ? resolved.sourceLabel : undefined;

    const isNameHidden = warnings.includes('address-like-name');

    let line1: React.ReactNode;
    if (!hasLabelProp && resolved.isLoading) {
        line1 = <StateSkeletonBar size="lg" width={96} />;
    } else if (isNameHidden) {
        // A name that looks like an address is not shown where you sign: it could pass for the address itself.
        line1 = <SigningWarning>{texts.addressLikeNameOnSigning}</SigningWarning>;
    } else if (name != null) {
        line1 = (
            <>
                <WarningIcons texts={texts} warnings={warnings} />
                {chipName != null && (
                    <>
                        <span className="sr-only">{texts.sourceOtherWorkspace(chipName)}, </span>
                        <AddressChip name={chipName} />
                    </>
                )}
                <bdi className="truncate">{name}</bdi>
            </>
        );
    } else {
        line1 = <span className="text-surface-secondary">{texts.noNameSaved}</span>;
    }

    // Where the user signs, every warning is a line of text, not only an icon.
    const warningLines = isNameHidden
        ? []
        : sortWarnings(warnings).map((warning) => (
              <SigningWarning key={warning}>
                  {warning === 'other-network'
                      ? texts.otherNetworkOnSigning(
                            resolved.networkLabel ?? texts.unknownNetwork(resolved.chainId ?? ''),
                        )
                      : texts[warningTextKey[warning]]}
              </SigningWarning>
          ));

    return (
        <span className={classNames('inline-flex max-w-full min-w-0 flex-col gap-y-tight--fixed-2', className)}>
            {isNameHidden ? line1 : <span className="flex h-6 min-w-0 items-center gap-x-tight">{line1}</span>}
            {warningLines}
            {addressLine}
        </span>
    );
};

/**
 * Shows an address, named from the `AddressResolutionProvider`. Under `AddressDisplayBoundary`, where the user signs, it
 * always shows the name, the full address and its copy button: there it uses only `label`, `chainId`, `href`,
 * `isExternal` and `addressOnly`, and ignores `copy`, `popover`, `text`, `showCompleteAddress` and
 * `hasInteractiveAncestor`.
 */
export const AddressOutput: React.FC<IAddressOutputProps> = (props) => {
    const isDecisionSurface = useContext(AddressDisplayBoundaryContext);

    return isDecisionSurface ? <AddressOutputBoundary {...props} /> : <AddressOutputInline {...props} />;
};
