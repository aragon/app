import classNames from 'classnames';
import { type ClipboardEvent, useContext, useRef } from 'react';
import type { CoreCopy } from '../../assets';
import { addressUtils } from '../../utils';
import {
    checkLabel,
    formatAddressText,
    formatShortAddress,
    warnDroppedOverride,
    warnNotAnAddress,
} from '../addressResolution/addressLabelUtils';
import { AddressNetworkContext } from '../addressResolution/addressNetworkProvider';
import { AddressEditContext } from '../addressResolution/addressResolutionProvider';
import { useResolveAddress } from '../addressResolution/useResolveAddress';
import { Button } from '../button';
import { useGukCoreContext } from '../gukCoreProvider';
import { HashOutput } from '../hashOutput';
import { Icon, IconType } from '../icon';
import { Link } from '../link';
import { StateSkeletonBar } from '../states';
import { AddressChip } from './addressChip';
import { AddressDisplayBoundaryContext } from './addressDisplayBoundary';
import { InteractiveAncestorContext } from './interactiveAncestorContext';
import { FullValue, PopoverTitle, PopoverValue, ValuePopover } from './valuePopover';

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
     * otherwise the resolved name shows. Under `AddressDisplayBoundary` it never takes the place of a name: it shows muted
     * and marked as an entity name, after the resolved name (`name · label`), or alone when there is none, and once when
     * the two match ignoring case. With `addressOnly` it only titles the popover.
     */
    label?: string;
    /**
     * Network of the address, to look up names saved for one network. Defaults to the one of the nearest
     * `AddressNetworkProvider`.
     */
    chainId?: number;
    /**
     * Shows the name as plain text, for lists, tables and titles that have no room for a chip: no chip. The popover
     * stays. A name from another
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
     * URL the label links to, typically a block explorer. The address is copied from the popover, which opens on hover
     * while a tap follows the link.
     */
    href?: string;
    /**
     * Whether the `href` link is external (opens in a new tab with an arrow icon). Set to false for in-app navigation.
     * @default true
     */
    isExternal?: boolean;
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
     * hangs off a non-focusable trigger, so the component never nests an
     * interactive control inside another one, adds a tab stop, or competes for the container's click. Defaults to the
     * nearest `InteractiveAncestorContext` value, so wrapper components can set it once for a whole subtree.
     * @default false
     */
    hasInteractiveAncestor?: boolean;
    /**
     * Shows the address only, never a name, for an entity whose own name the caller shows next to it (a DAO card, a
     * gauge). No name is looked up. Pass that entity name as `label`: it titles the popover (after the same checks as
     * any override), while the inline text stays the short address. The popover keeps the full address and its copy
     * button, with no button to name it. Under `AddressDisplayBoundary` it shows the full address alone. `popover` and
     * `href` work as usual.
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
        popover = true,
        addressOnly = false,
        className,
    } = props;

    // With `addressOnly` there is no name to look up.
    const resolved = useResolveAddress(addressOnly ? undefined : address, chainId);
    const isLink = href != null && href.length > 0;

    // With `addressOnly` the label only titles the popover: the inline text stays the short address.
    const override = checkOverride(label);
    const hasLabelProp = override != null;
    const resolvedLabel = hasLabelProp ? undefined : resolved.label;
    const warnings = override?.warnings ?? resolved.warnings;

    const rootRef = useRef<HTMLSpanElement>(null);
    const labelRef = useRef<HTMLElement>(null);

    const checksumAddress = addressUtils.getChecksum(address);
    const shortAddress = formatShortAddress(address);

    // What the label says: the override, the name as is, or the text form for places with no chip.
    let shownLabel: string | undefined;
    if (override != null && !addressOnly) {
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

    const network = chainId ?? contextChainId;

    // An unnamed address can be named, and a name that fails the checks renamed. A good name is edited where it was
    // saved, and an entity's own name (`label`) is not edited here.
    const hasFailingName = warnings.includes('invalid-label') || warnings.includes('address-like-name');
    const isEditable =
        onEdit != null &&
        !addressOnly &&
        !hasLabelProp &&
        (resolvedLabel == null ? resolved.isResolved : hasFailingName);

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
        nameSource != null && resolved.chainId != null && resolved.chainId !== 0
            ? (resolved.networkLabel ?? texts.unknownNetwork(resolved.chainId))
            : undefined;

    // The title is the name, or the short form when there is none: the address's current name.
    const popoverContent = (close: () => void) => (
        <>
            <span className="flex flex-col gap-tight--fixed-2 px-inset-tight">
                <span className="flex items-center justify-between gap-related">
                    <PopoverTitle>{override?.label ?? resolvedLabel ?? shortAddress}</PopoverTitle>
                    {(networkText != null || isEditable) && (
                        <span className="flex shrink-0 items-center gap-related">
                            {networkText != null && (
                                <span
                                    // biome-ignore lint/plugin/noPrimitiveTypography: 12px at every width, added with the address book after the migration; no role assigned yet
                                    className="text-xs text-surface-secondary"
                                >
                                    {networkText}
                                </span>
                            )}
                            {isEditable && (
                                <Button
                                    aria-label={texts.nameThisAddress}
                                    iconLeft={IconType.PEN}
                                    onClick={() => {
                                        close();
                                        onEdit(checksumAddress, network);
                                    }}
                                    size="sm"
                                    title={texts.nameThisAddress}
                                    variant="tertiary"
                                />
                            )}
                        </span>
                    )}
                </span>
                {nameSource != null && (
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
                )}
            </span>
            {/* The warnings stand apart from the title: 20px below it, where the other blocks are 12px apart. */}
            {sortWarnings(warnings).map((warning, index) => (
                <span
                    className={classNames(
                        // biome-ignore lint/plugin/noPrimitiveTypography: 12px at every width, added with the address book after the migration; no role assigned yet
                        'flex items-center gap-tight--fixed-6 px-inset-tight text-xs text-warning-primary',
                        { 'mt-related--fixed-8': index === 0 },
                    )}
                    key={warning}
                >
                    <WarningLineIcon />
                    <span className="min-w-0 grow">{texts[warningTextKey[warning]]}</span>
                </span>
            ))}
            <PopoverValue copyLabel={texts.copyAddress} value={checksumAddress} />
        </>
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
    const output = popover ? (
        <ValuePopover
            content={popoverContent}
            hasInteractiveAncestor={hasInteractiveAncestor}
            isLink={isLink}
            triggerName={triggerName}
        >
            {labelElement}
        </ValuePopover>
    ) : (
        labelElement
    );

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

        if (isInside && touchesLabel && !selected.includes(checksumAddress)) {
            event.clipboardData.setData('text/plain', `${selected} (${checksumAddress})`);
            event.preventDefault();
        }
    };

    // The root is a span so the component stays valid phrasing content inside paragraphs and headings. Copy lives in
    // the popover.
    return (
        <span
            className={classNames('inline-flex max-w-full min-w-0 items-center', className)}
            onCopy={handleCopyEvent}
            ref={rootRef}
        >
            {output}
        </span>
    );
};

/**
 * Decision surface: the full address with its copy button, then the name on the line below when there is one.
 */
const AddressOutputBoundary: React.FC<IAddressOutputProps> = (props) => {
    const { address, label, chainId, href, isExternal = true, addressOnly = false, className } = props;
    const { copy: copyTexts } = useGukCoreContext();
    const texts = copyTexts.addressOutput;
    const resolved = useResolveAddress(addressOnly ? undefined : address, chainId);
    const addressLine = <FullValue href={href} isExternal={isExternal} value={addressUtils.getChecksum(address)} />;

    // The caller shows the entity's own name: the full address is all there is to add.
    if (addressOnly) {
        return <span className={classNames('inline-flex max-w-full min-w-0', className)}>{addressLine}</span>;
    }

    const override = checkOverride(label);
    // Where the user signs, the entity's own name never takes the place of a name: it is chosen by whoever deployed the
    // contract, so it always shows muted and marked, after the resolved name when there is one. A resolved name that
    // looks like an address is not shown, and a line says so.
    const isResolvedNameHidden = resolved.warnings.includes('address-like-name');
    const resolvedName = isResolvedNameHidden ? undefined : resolved.label;
    const entityName =
        override != null && override.label.toLowerCase() !== resolvedName?.toLowerCase() ? override.label : undefined;
    // A hidden name has its own line, below, so its warning is not repeated.
    const warnings = [
        ...new Set([
            ...(isResolvedNameHidden ? [] : resolved.warnings),
            ...(entityName == null ? [] : (override?.warnings ?? [])),
        ]),
    ];
    const chipName = resolvedName != null && resolved.source === 'other-workspace' ? resolved.sourceLabel : undefined;
    // Where the name comes from, said to a screen reader before it when an entity name follows.
    const sourceText = {
        workspace: resolved.sourceLabel || texts.sourceWorkspace,
        'known-account': resolved.sourceLabel || texts.sourceKnownAccount,
        ens: texts.sourceEns,
    };

    // With no label to show instead, the line saying the name is hidden takes the place of the name.
    const isNameHidden = isResolvedNameHidden && override == null;

    // No name, no line: nothing says the address has none. While the name loads, a label waits too, so nothing moves.
    let nameLine: React.ReactNode;
    if (resolved.isLoading) {
        nameLine = <StateSkeletonBar size="lg" width={96} />;
    } else if (isNameHidden) {
        // A name that looks like an address is not shown where you sign: it could pass for the address itself.
        nameLine = <SigningWarning>{texts.addressLikeNameOnSigning}</SigningWarning>;
    } else if (resolvedName != null || entityName != null) {
        nameLine = (
            <>
                <WarningIcons texts={texts} warnings={warnings} />
                {chipName != null && (
                    <>
                        <span className="sr-only">{texts.sourceOtherWorkspace(chipName)}, </span>
                        <AddressChip name={chipName} />
                    </>
                )}
                {resolvedName != null &&
                    entityName != null &&
                    resolved.source != null &&
                    resolved.source !== 'other-workspace' && (
                        <span className="sr-only">{sourceText[resolved.source]}: </span>
                    )}
                {resolvedName != null && <bdi className="truncate">{resolvedName}</bdi>}
                {entityName != null && (
                    <span className="flex min-w-0 shrink items-center gap-x-tight text-surface-tertiary">
                        {resolvedName != null && <span aria-hidden={true}>·</span>}
                        <span className="sr-only">
                            {resolvedName != null && ', '}
                            {texts.alsoKnownAs}:{' '}
                        </span>
                        <bdi className="truncate">{entityName}</bdi>
                    </span>
                )}
            </>
        );
    }

    // Where the user signs, every warning is a line of text, not only an icon.
    const warningLines = isNameHidden
        ? []
        : [
              ...(isResolvedNameHidden
                  ? [<SigningWarning key="hidden-name">{texts.addressLikeNameOnSigning}</SigningWarning>]
                  : []),
              ...sortWarnings(warnings).map((warning) => (
                  <SigningWarning key={warning}>
                      {warning === 'other-network'
                          ? texts.otherNetworkOnSigning(
                                resolved.networkLabel ?? texts.unknownNetwork(resolved.chainId ?? ''),
                            )
                          : texts[warningTextKey[warning]]}
                  </SigningWarning>
              )),
          ];

    return (
        <span className={classNames('inline-flex max-w-full min-w-0 flex-col gap-y-tight--fixed-2', className)}>
            {addressLine}
            {isNameHidden || nameLine == null ? (
                nameLine
            ) : (
                <span className="flex h-6 min-w-0 items-center gap-x-tight">{nameLine}</span>
            )}
            {warningLines}
        </span>
    );
};

/**
 * Shows an address, named from the `AddressResolutionProvider`. Under `AddressDisplayBoundary`, where the user signs, it
 * always shows the full address and its copy button, with the name below it when there is one: there it uses only `label`, `chainId`, `href`,
 * `isExternal` and `addressOnly`, and ignores `popover`, `text`, `showCompleteAddress` and
 * `hasInteractiveAncestor`. A value that is not an address shows through `HashOutput`, with a warning for developers:
 * it keeps `href`, `popover` and `hasInteractiveAncestor`, and its link always opens in a new tab.
 */
export const AddressOutput: React.FC<IAddressOutputProps> = (props) => {
    const isDecisionSurface = useContext(AddressDisplayBoundaryContext);
    const inheritedInteractiveAncestor = useContext(InteractiveAncestorContext);

    // A value that is not an address has no name: it shows as a hash, so bad data never breaks the page. It keeps the
    // popover switch and the interactive container of the caller.
    if (!addressUtils.isAddress(props.address)) {
        warnNotAnAddress(props.address);
        const { address, href, popover, hasInteractiveAncestor = inheritedInteractiveAncestor, className } = props;

        return popover === false ? (
            <span className={className}>{addressUtils.truncateHash(address)}</span>
        ) : (
            <InteractiveAncestorContext.Provider value={hasInteractiveAncestor}>
                <HashOutput className={className} href={href} value={address} />
            </InteractiveAncestorContext.Provider>
        );
    }

    return isDecisionSurface ? <AddressOutputBoundary {...props} /> : <AddressOutputInline {...props} />;
};
