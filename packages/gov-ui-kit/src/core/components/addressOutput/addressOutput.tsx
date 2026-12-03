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
import { AddressEditContext, AddressResolutionContext } from '../addressResolution/addressResolutionProvider';
import type { IResolvedName } from '../addressResolution/addressResolutionStore';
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
     * The name the caller knows for the address, such as a token symbol or a contract name. Leave it unset normally:
     * names come from the `AddressResolutionProvider`. When set, it shows inline and titles the popover, unless you have
     * a saved name for the address here, which then shows with `name` listed in the popover. It is used only if it
     * passes the checks of a saved name (safe to show, not looking like an address).
     */
    name?: string;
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
     * What shows inline: `auto`, the first name, else the truncated address; `address`, the truncated address, next
     * to its entity's own name (a DAO card, a gauge). The popover is the same in both, titled by `name` if given,
     * unless you have a saved name for the address.
     * @default auto
     */
    mode?: 'auto' | 'address';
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

// The name an address shows first: one of its resolved names, or one given by the caller, which has no source.
type ITitle = Pick<IResolvedName, 'label' | 'warnings'> & Partial<IResolvedName>;

const isResolvedName = (name?: ITitle): name is IResolvedName => name?.source != null;

/**
 * A given name passes the checks of a saved name: safe to show, and not looking like an address. One that fails is
 * ignored, so the resolved names show instead.
 */
const checkGivenName = (name?: string): ITitle | undefined => {
    if (name == null) {
        return undefined;
    }

    const result = checkLabel({ label: name });

    if (!result.ok) {
        warnDroppedOverride('AddressOutput', 'name', name);
    }

    return result.ok ? { label: name, warnings: result.warnings } : undefined;
};

/**
 * The names of an address and the one it shows first: your own name on this network or all networks, else the given
 * name, else the first resolved name. A given name that reads like a resolved one, ignoring case, is that name, with
 * its source, scope and mark; any other given name stands on its own (`givenName`), checked as a resolved name is
 * (`same-name-as-yours` included).
 */
const useNames = (
    address: string | undefined,
    chainId: number | undefined,
    givenText: string | undefined,
    // `full`: every name (the popover). `unlessGiven`: no resolver call once a given name shows (the inline text).
    lookup: 'full' | 'first' | 'unlessGiven',
) => {
    const store = useContext(AddressResolutionContext);
    const contextChainId = useContext(AddressNetworkContext);
    const given = checkGivenName(givenText);
    const resolved = useResolveAddress(address, chainId, {
        full: lookup === 'full',
        localOnly: lookup === 'unlessGiven' && given != null,
    });
    const network = chainId ?? contextChainId;
    const match = resolved.names.find((name) => name.label.toLowerCase() === given?.label.toLowerCase());
    let givenName: ITitle | undefined;

    if (given != null && match == null) {
        const isYourNameElsewhere = address != null && store?.isYourNameForAnotherAddress(given.label, address);
        givenName = isYourNameElsewhere ? { ...given, warnings: [...given.warnings, 'same-name-as-yours'] } : given;
    }

    // Your own name here wins; the given name then is one more row of the popover.
    const ownName = resolved.names.find((name) => isYoursOn(name, network));
    const title = ownName ?? match ?? givenName ?? resolved.names[0];

    return { ...resolved, title, givenName, ownName, network };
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

// Where a name comes from, muted: the workspace it was saved in (another workspace shows as its chip), the DAO or
// ENS, and the network when it was saved for one.
const NameScope: React.FC<{ name: IResolvedName; texts: CoreCopy['addressOutput'] }> = ({ name, texts }) => {
    const sourceText = {
        // The name of the workspace, or the generic text when it has none.
        workspace: name.sourceLabel || texts.sourceWorkspace,
        'known-account': name.sourceLabel || texts.sourceKnownAccount,
        dao: name.isSelfReported ? texts.sourceDaoSelfReported : texts.sourceDao,
        ens: texts.sourceEns,
    };

    return name.source === 'other-workspace' ? (
        <>
            <span className="sr-only">{texts.sourceOtherWorkspace(name.sourceLabel ?? '')}</span>
            <AddressChip name={name.sourceLabel ?? ''} />
        </>
    ) : (
        <bdi>{sourceText[name.source]}</bdi>
    );
};

// A name of yours (your workspace and its accounts) on this network or on all networks.
const isYoursOn = (name: IResolvedName, network?: number) =>
    (name.source === 'workspace' || name.source === 'known-account') &&
    (name.chainId === 0 || name.chainId === network);

// The muted mark after a name the entity chose for itself.
const SelfReportedMark: React.FC<{ texts: CoreCopy['addressOutput'] }> = ({ texts }) => (
    <span className="shrink-0 text-surface-secondary">{texts.selfReported}</span>
);

// A name saved for one network says which; one for all networks says nothing.
const networkTextOf = (name: ITitle | undefined, texts: CoreCopy['addressOutput']) =>
    name?.chainId != null && name.chainId !== 0 ? (name.networkLabel ?? texts.unknownNetwork(name.chainId)) : undefined;

interface IAddressPopoverBodyProps extends Pick<IAddressOutputProps, 'address' | 'chainId' | 'name'> {
    close: () => void;
}

// The popover of an address: its title with its scope and warnings, every other name with its scope, then the full
// address. Opening it asks for the full list, so names hidden behind the first one load.
const AddressPopoverBody: React.FC<IAddressPopoverBodyProps> = (props) => {
    const { address, chainId, name: givenText, close } = props;
    const onEdit = useContext(AddressEditContext);
    const { copy: copyTexts } = useGukCoreContext();
    const texts = copyTexts.addressOutput;

    const resolved = useNames(address, chainId, givenText, 'full');
    const { names, title, givenName, ownName, network } = resolved;
    const warnings = title?.warnings ?? [];
    const checksumAddress = addressUtils.getChecksum(address);
    const networkText = networkTextOf(title, texts);
    // A name that reads like the title adds nothing, nor one shown already with the same scope, ignoring case.
    const rowKeyOf = (name: ITitle) =>
        `${name.source}:${name.sourceLabel ?? ''}:${name.chainId}:${name.label.toLowerCase()}`;
    const otherRows = [
        ...new Map(
            [...(givenName == null ? [] : [givenName]), ...names]
                .filter((name) => name.label.toLowerCase() !== title?.label.toLowerCase())
                .map((name) => [rowKeyOf(name), name] as const),
        ),
    ].map(([key, name]) => ({ key, name }));

    // An address can be named whenever it has no good name of yours on this network or on all networks: a name of
    // yours saved only for another network still lets you name it here. Your own name that fails the checks is
    // renamed.
    const isFailing = (name: IResolvedName) =>
        name.warnings.includes('invalid-label') || name.warnings.includes('address-like-name');
    const hasGoodOwnName = names.some((name) => isYoursOn(name, network) && !isFailing(name));
    const isEditable = onEdit != null && !hasGoodOwnName && !(names.length === 0 && resolved.isLoading);
    const editText = ownName != null && isFailing(ownName) ? texts.rename : texts.nameThisAddress;

    return (
        <>
            <span className="flex flex-col gap-tight--fixed-2 px-inset-tight">
                <span className="flex items-center justify-between gap-related">
                    <PopoverTitle>{title?.label ?? formatShortAddress(address)}</PopoverTitle>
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
                                    aria-label={editText}
                                    iconLeft={IconType.PEN}
                                    onClick={() => {
                                        close();
                                        onEdit(checksumAddress, network);
                                    }}
                                    size="sm"
                                    title={editText}
                                    variant="tertiary"
                                />
                            )}
                        </span>
                    )}
                </span>
                {isResolvedName(title) && (
                    <span
                        // biome-ignore lint/plugin/noPrimitiveTypography: 12px at every width, added with the address book after the migration; no role assigned yet
                        className="flex items-center gap-tight--fixed-6 text-xs text-surface-secondary"
                    >
                        <NameScope name={title} texts={texts} />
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
            {/* The other names of the address, best first, each with its scope on the right: one block. */}
            {otherRows.length > 0 && (
                <span className="flex flex-col gap-tight px-inset-tight">
                    {otherRows.map(({ key, name }) => {
                        const otherNetworkText = networkTextOf(name, texts);

                        return (
                            <span className="flex items-center justify-between gap-related" key={key}>
                                <span className="flex min-w-0 items-center gap-x-tight">
                                    <WarningIcons texts={texts} warnings={name.warnings} />
                                    <bdi className="truncate">{name.label}</bdi>
                                </span>
                                <span
                                    // biome-ignore lint/plugin/noPrimitiveTypography: 12px at every width, added with the address book after the migration; no role assigned yet
                                    className="flex shrink-0 items-center gap-tight--fixed-6 text-xs text-surface-secondary"
                                >
                                    {isResolvedName(name) && <NameScope name={name} texts={texts} />}
                                    {otherNetworkText != null && <span>{otherNetworkText}</span>}
                                </span>
                            </span>
                        );
                    })}
                </span>
            )}
            <PopoverValue copyLabel={texts.copyAddress} value={checksumAddress} />
        </>
    );
};

const AddressOutputInline: React.FC<IAddressOutputProps> = (props) => {
    const inheritedInteractiveAncestor = useContext(InteractiveAncestorContext);
    const { copy: copyTexts } = useGukCoreContext();
    const texts = copyTexts.addressOutput;

    const {
        address,
        name,
        chainId,
        text = false,
        showCompleteAddress = false,
        href,
        isExternal = true,
        hasInteractiveAncestor = inheritedInteractiveAncestor,
        popover = true,
        mode = 'auto',
        className,
    } = props;

    // Inline, no name shows in `address` mode.
    const { title } = useNames(
        mode === 'address' ? undefined : address,
        chainId,
        mode === 'address' ? undefined : name,
        'unlessGiven',
    );
    const isLink = href != null && href.length > 0;
    const warnings = title?.warnings ?? [];

    const rootRef = useRef<HTMLSpanElement>(null);
    const labelRef = useRef<HTMLElement>(null);

    const checksumAddress = addressUtils.getChecksum(address);
    const shortAddress = formatShortAddress(address);

    // What the label says: the name as is, or its text form for places with no chip.
    const shownLabel = isResolvedName(title) && text ? formatAddressText(title) : title?.label;

    const chipName = !text && title?.source === 'other-workspace' ? title.sourceLabel : undefined;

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
                {title?.isSelfReported && <SelfReportedMark texts={texts} />}
            </>
        );
    } else {
        // The full address wraps rather than being cut: every character of it counts.
        content = showCompleteAddress ? (
            <span className="break-all">{checksumAddress}</span>
        ) : (
            <span className="truncate">{shortAddress}</span>
        );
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

    const popoverContent = (close: () => void) => (
        <AddressPopoverBody address={address} chainId={chainId} close={close} name={name} />
    );

    // The name says where the label comes from and what to check, since it replaces the content of the trigger.
    const triggerName =
        shownLabel != null
            ? texts.showAddress([
                  ...(title?.source === 'other-workspace' ? [texts.sourceOtherWorkspace(title.sourceLabel ?? '')] : []),
                  title?.label ?? shownLabel,
                  ...(title?.isSelfReported ? [texts.selfReported] : []),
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
    const { address, chainId, href, isExternal = true, mode = 'auto', className } = props;
    const { copy: copyTexts } = useGukCoreContext();
    const texts = copyTexts.addressOutput;
    const resolved = useNames(mode === 'address' ? undefined : address, chainId, props.name, 'first');
    // A given name that is none of the resolved names: the entity's own name.
    const { givenName } = resolved;
    const addressLine = <FullValue href={href} isExternal={isExternal} value={addressUtils.getChecksum(address)} />;

    // The caller shows the entity's own name: the full address is all there is to add.
    if (mode === 'address') {
        return <span className={classNames('inline-flex max-w-full min-w-0', className)}>{addressLine}</span>;
    }

    // Where the user signs, the entity's own name never takes the place of a name: it is chosen by whoever deployed the
    // contract, so it always shows muted and marked, after the resolved name when there is one. A resolved name that
    // looks like an address is not shown, and a line says so.
    const [name] = resolved.names;
    const isResolvedNameHidden = name?.warnings.includes('address-like-name') ?? false;
    const resolvedName = isResolvedNameHidden ? undefined : name?.label;
    const entityName =
        givenName != null && givenName.label.toLowerCase() !== resolvedName?.toLowerCase()
            ? givenName.label
            : undefined;
    // A hidden name has its own line, below, so its warning is not repeated.
    const warnings = [
        ...new Set([
            ...(isResolvedNameHidden ? [] : (name?.warnings ?? [])),
            ...(entityName == null ? [] : (givenName?.warnings ?? [])),
        ]),
    ];
    const chipName = resolvedName != null && name?.source === 'other-workspace' ? name.sourceLabel : undefined;
    // Where the name comes from, said to a screen reader before it when an entity name follows.
    const sourceText = {
        workspace: name?.sourceLabel || texts.sourceWorkspace,
        'known-account': name?.sourceLabel || texts.sourceKnownAccount,
        dao: texts.sourceDao,
        ens: texts.sourceEns,
    };

    // With no label to show instead, the line saying the name is hidden takes the place of the name.
    const isNameHidden = isResolvedNameHidden && givenName == null;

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
                {resolvedName != null && entityName != null && name != null && name.source !== 'other-workspace' && (
                    <span className="sr-only">{sourceText[name.source]}: </span>
                )}
                {resolvedName != null && <bdi className="truncate">{resolvedName}</bdi>}
                {resolvedName != null && name?.isSelfReported && <SelfReportedMark texts={texts} />}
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
                          ? texts.otherNetworkOnSigning(name?.networkLabel ?? texts.unknownNetwork(name?.chainId ?? ''))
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
 * Shows an address, named from the `AddressResolutionProvider`. With the layout of `AddressDisplayBoundary` on (it is
 * off for now), it shows the full address and its copy button, with the name below it when there is one: there it uses
 * only `name`, `chainId`, `href`, `isExternal` and `mode`, and ignores `popover`, `text`,
 * `showCompleteAddress` and `hasInteractiveAncestor`. A value that is not an address shows through `HashOutput`, with a
 * warning for developers: it keeps `href`, `popover` and `hasInteractiveAncestor`, and its link always opens in a new
 * tab.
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
