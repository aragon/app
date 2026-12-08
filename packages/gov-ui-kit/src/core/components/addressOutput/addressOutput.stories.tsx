import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import {
    AddressNetworkProvider,
    AddressResolutionProvider,
    addressEntryKey,
    type IAddressEntry,
} from '../addressResolution';
import { Avatar } from '../avatars';
import { Button } from '../button';
import { Dialog } from '../dialogs';
import { Radio, RadioGroup } from '../forms';
import { Tag } from '../tag';
import { AddressDisplayBoundary } from './addressDisplayBoundary';
import { AddressOutput, type IAddressOutputProps } from './addressOutput';

const meta: Meta<typeof AddressOutput> = {
    title: 'Core/AddressOutput',
    component: AddressOutput,
    argTypes: {
        address: {
            control: 'text',
            description: 'Address to display, always the source of truth of the component.',
        },
        name: {
            control: 'text',
            description:
                'The name the caller knows, such as a token symbol. Leave it unset normally: names come from the AddressResolutionProvider. When set, it shows first, inline and as the popover title, if it passes the name checks.',
        },
        chainId: {
            control: 'number',
            description: 'Network of the address. Defaults to the one of the nearest AddressNetworkProvider.',
        },
        text: {
            control: 'boolean',
            description: 'Plain text name for lists, tables and titles: no chip. The popover stays.',
        },
        showCompleteAddress: {
            control: 'boolean',
            description:
                'Renders the full checksummed address instead of the truncated one. Ignored when a name shows.',
        },
        href: {
            control: 'text',
            description:
                'URL the label links to, typically a block explorer. The address is copied from the popover, which opens on hover while a tap follows the link.',
        },
        isExternal: {
            control: 'boolean',
            description: 'Whether the href link is external (new tab + arrow). Set false for in-app navigation.',
        },
        popover: {
            control: 'boolean',
            description:
                'Shows the popover on hover, keyboard focus and tap: name, source, warnings, the full address with copy and, when the provider sets onEdit, the pencil that names or renames it. False turns it all off.',
        },
        mode: {
            control: 'radio',
            options: ['auto', 'address'],
            description:
                'auto: the first name inline, else the truncated address. address: the truncated address inline, beside an entity that shows its own name; name then only titles the popover, unless you have a saved name for the address.',
        },
    },
};

type Story = StoryObj<typeof AddressOutput>;

const address = '0xd8da6bf26964af9d7eed9e03e53415d37aa96045';

/**
 * Default usage. The popover is on by default: it shows the full checksummed address and its copy button on hover,
 * keyboard focus and tap. There is no other copy button.
 */
export const Default: Story = {
    args: { address },
    render: (props) => (
        <div className="flex h-20 items-end">
            <AddressOutput {...props} />
        </div>
    ),
};

/**
 * The label stays the display only; the popover shows the same checksummed address whatever the label is.
 */
export const WithLabel: Story = {
    args: { address, name: 'vitalik.eth' },
    render: (props) => (
        <div className="flex h-20 items-end">
            <AddressOutput {...props} />
        </div>
    ),
};

/**
 * Escape hatch that renders the full checksummed address instead of the truncated one.
 */
export const Full: Story = {
    args: { address, showCompleteAddress: true },
    render: (props) => (
        <div className="flex h-20 items-end">
            <AddressOutput {...props} />
        </div>
    ),
};

/**
 * With `mode="address"`, the short address sits beside an entity's own name. That name, passed as `name`, titles the
 * popover, with the resolved names under it.
 */
export const AddressMode: Story = {
    render: () => (
        <div className="flex h-20 items-end gap-2 text-sm">
            <span className="text-neutral-800">Test andr · Avalanche</span>
            <Resolved entry={{ label: 'treasury.eth', source: 'ens' }} mode="address" name="Test andr" />
        </div>
    ),
};

/**
 * With `href`, the label is rendered as an external explorer link, so a tap keeps navigating. The popover then only
 * opens on hover, and holds the copy button.
 */
export const Link: Story = {
    args: { address, href: `https://etherscan.io/address/${address}` },
    render: (props) => (
        <div className="flex h-20 items-end">
            <AddressOutput {...props} />
        </div>
    ),
};

/**
 * With the popover off, the address is plain text.
 */
export const PlainText: Story = {
    args: { address, popover: false },
    render: (props) => (
        <div className="flex h-20 items-end">
            <AddressOutput {...props} />
        </div>
    ),
};

/**
 * Reproduces the popover opening on its own when the component sits inside a dialog.
 *
 * A dialog moves focus into its content on open: Radix's `FocusScope` focuses the first tabbable element it finds,
 * skipping links, and a Radix tooltip trigger opens instantly on focus without telling programmatic focus apart from
 * a keyboard `Tab`. So whenever the dialog's first tabbable element is one of the tooltip triggers this component
 * renders, that tooltip is already open when the dialog appears.
 *
 * Pick a layout and open the dialog with the mouse only:
 *
 * - `address` — the popover button is first, so the popover opens on open.
 * - `link` — the popover trigger is a link and gets skipped, so no tooltip opens.
 * - `close button` / `preceding button` — focus lands elsewhere and no tooltip opens, which is the correct behaviour.
 */
export const InsideDialog: Story = {
    args: { address },
    render: (props) => {
        const [layout, setLayout] = useState('address');
        const [open, setOpen] = useState(false);

        const closeDialog = () => setOpen(false);

        return (
            <div className="flex flex-col items-start gap-4">
                <RadioGroup
                    className="md:grid md:grid-cols-2"
                    label="First tabbable element of the dialog"
                    onValueChange={setLayout}
                    value={layout}
                >
                    <Radio label="Address popover button" value="address" />
                    <Radio label="Address rendered as a link" value="link" />
                    <Radio label="Header close button" value="close-button" />
                    <Radio label="A preceding button" value="preceding-button" />
                </RadioGroup>
                <Button onClick={() => setOpen(true)} variant="primary">
                    Open dialog
                </Button>
                <Dialog.Root onOpenChange={setOpen} open={open}>
                    <Dialog.Header
                        onClose={layout === 'close-button' ? closeDialog : undefined}
                        title="Address details"
                    />
                    <Dialog.Content className="flex flex-col items-start gap-4 pb-4 md:pb-6">
                        {layout === 'preceding-button' && <Button variant="secondary">Focused on open</Button>}
                        <AddressOutput
                            {...props}
                            href={layout === 'link' ? `https://etherscan.io/address/${props.address}` : undefined}
                        />
                    </Dialog.Content>
                </Dialog.Root>
            </div>
        );
    },
};

export default meta;

const withEntry = (entry?: IAddressEntry, chainId = 0) =>
    new Map(entry == null ? [] : [[addressEntryKey(address, chainId), [entry]]]);

const Resolved: React.FC<{
    entry?: IAddressEntry;
    chainId?: number;
    entryChainId?: number;
    onEdit?: boolean;
    boundary?: boolean;
    text?: boolean;
    mode?: IAddressOutputProps['mode'];
    name?: string;
    resolve?: () => Promise<IAddressEntry[]>;
}> = ({ entry, chainId, entryChainId, onEdit, boundary, text, mode, name, resolve }) => {
    const output = <AddressOutput address={address} mode={mode} name={name} text={text} />;

    return (
        <AddressResolutionProvider
            entries={withEntry(entry, entryChainId)}
            onEdit={onEdit ? () => undefined : undefined}
            // The app draws the avatar of the address (its MemberAvatar); here, a plain one stands in.
            renderAvatar={onEdit ? () => <Avatar size="md" /> : undefined}
            resolve={resolve}
        >
            <AddressNetworkProvider chainId={chainId}>
                <div className="flex min-h-32 w-80 items-start pt-2">
                    {boundary ? <AddressDisplayBoundary>{output}</AddressDisplayBoundary> : output}
                </div>
            </AddressNetworkProvider>
        </AddressResolutionProvider>
    );
};

/**
 * A name from the provider replaces the short address. Hover the name to see the address, the source and the network.
 */
export const OwnName: Story = { render: () => <Resolved entry={{ label: 'Treasury', source: 'workspace' }} /> };

// Stable, so the story keeps what it resolved.
const resolveEns = () => Promise.resolve([{ label: 'treasury.eth', source: 'ens' as const }]);

/**
 * An address with several names: the first one titles the popover, the others follow with their scope. Hovering loads
 * the ENS name too. A name a DAO chose for itself has the scope "Self-reported name".
 */
export const SeveralNames: Story = {
    render: () => (
        <AddressResolutionProvider
            entries={
                new Map<string, IAddressEntry[]>([
                    [
                        addressEntryKey(address, 0),
                        [
                            { label: 'Treasury', source: 'workspace', sourceLabel: 'Mine' },
                            { label: 'Ops vault', source: 'other-workspace', sourceLabel: 'Ops' },
                            { label: 'Lido DAO', source: 'dao', isSelfReported: true },
                        ],
                    ],
                ])
            }
            resolve={resolveEns}
        >
            <div className="flex min-h-32 w-80 items-start pt-2">
                <AddressOutput address={address} />
            </div>
        </AddressResolutionProvider>
    ),
};

/**
 * A name a DAO chose for itself shows alone, and its popover reads "Self-reported name".
 */
export const SelfReported: Story = {
    render: () => <Resolved entry={{ label: 'Lido DAO', source: 'dao', isSelfReported: true }} />,
};

/**
 * Your saved name wins over a name the caller gives: it shows inline, and the given name is listed in the popover.
 */
export const YourNameFirst: Story = {
    render: () => <Resolved entry={{ label: 'Treasury', source: 'workspace' }} name="USDC" />,
};

/**
 * A name saved for one network shows only on that network, and the popover says so.
 */
export const NetworkBound: Story = {
    render: () => (
        <Resolved
            chainId={8453}
            entry={{ label: 'Base Safe', source: 'workspace', networkLabel: 'Base' }}
            entryChainId={8453}
        />
    ),
};

/**
 * A name from another workspace carries a chip with the workspace name, on the background of the address field.
 */
export const OtherWorkspace: Story = {
    render: () => (
        <div className="flex flex-col gap-2">
            <Resolved entry={{ label: 'Treasury', source: 'other-workspace', sourceLabel: 'Workspace C' }} />
            <Tag label="You" />
            <Resolved entry={{ label: 'Treasury', source: 'other-workspace', sourceLabel: 'You' }} />
        </div>
    ),
};

/**
 * A long workspace name is cut in the chip. The popover has the full name.
 */
export const LongWorkspaceName: Story = {
    render: () => (
        <Resolved entry={{ label: 'Treasury', source: 'other-workspace', sourceLabel: 'A very long workspace name' }} />
    ),
};

/**
 * A right-to-left name stays in its own isolated box.
 */
export const RightToLeft: Story = { render: () => <Resolved entry={{ label: 'خزينة الدعم', source: 'workspace' }} /> };

/**
 * A name that starts with 0x is shown with a warning.
 */
export const WarningLooksLikeAddress: Story = {
    render: () => <Resolved entry={{ label: '0xDAO', source: 'workspace' }} />,
};

/**
 * A name that equals one of yours, for another address, is shown with a warning.
 */
export const WarningSameNameAsYours: Story = {
    render: () => (
        <AddressResolutionProvider
            entries={
                new Map<string, IAddressEntry[]>([
                    [
                        addressEntryKey('0x1111111111111111111111111111111111111111', 0),
                        [{ label: 'Treasury', source: 'workspace' }],
                    ],
                    [
                        addressEntryKey(address, 0),
                        [{ label: 'Treasury', source: 'other-workspace', sourceLabel: 'Workspace C' }],
                    ],
                ])
            }
        >
            <div className="flex min-h-32 pt-2">
                <AddressOutput address={address} />
            </div>
        </AddressResolutionProvider>
    ),
};

/**
 * A saved name that fails the checks shows with a warning first, its hidden characters written as codes. Its popover
 * says to check the address, with the button that renames it.
 */
export const InvalidName: Story = {
    render: () => <Resolved entry={{ label: 'Trea\u200Bsury', source: 'workspace' }} onEdit={true} />,
};

/**
 * A named address has its name as the popover title; an unnamed one has no title. With `onEdit` set on the provider,
 * every popover has a button on the right of its header: the plus ("Name this address") when you have no name for it
 * here, and an unnamed address is titled "Unnamed address". With `renderAvatar`, the avatar the app draws sits left of
 * the title.
 */
export const EditButton: Story = { render: () => <Resolved onEdit={true} /> };

/**
 * With a name of yours for the address on this network or all networks, the button is the pen, "Rename", and the source
 * line names your workspace.
 */
export const RenameButton: Story = {
    render: () => <Resolved entry={{ label: 'Treasury', source: 'workspace' }} onEdit={true} />,
};

/**
 * While the resolver works, the short address shows. Nothing moves when the name arrives.
 */
export const Loading: Story = {
    render: () => <Resolved resolve={() => new Promise<IAddressEntry[]>(() => undefined)} />,
};

/**
 * `text` shows the name as plain text, with the dotted underline of every address that opens a popover. A name from another workspace
 * reads `workspace › name`.
 */
export const TextMode: Story = {
    render: () => (
        <div className="flex flex-col gap-2">
            <Resolved entry={{ label: 'Treasury', source: 'workspace' }} text={true} />
            <Resolved
                entry={{ label: 'Treasury', source: 'other-workspace', sourceLabel: 'Workspace C' }}
                text={true}
            />
            <Resolved text={true} />
        </div>
    ),
};

/**
 * A decision surface. Its layout is off for now, so the addresses show as anywhere else.
 */
export const DecisionSurface: Story = {
    render: () => (
        <div className="flex flex-col gap-4">
            <Resolved
                boundary={true}
                entry={{ label: 'Treasury', source: 'other-workspace', sourceLabel: 'Workspace C' }}
            />
            <Resolved boundary={true} />
            <Resolved boundary={true} entry={{ label: 'Treasury', source: 'workspace' }} name="PluginSetupProcessor" />
            <Resolved boundary={true} entry={{ label: 'Vault 0x123456', source: 'workspace' }} />
            <Resolved boundary={true} resolve={() => new Promise<IAddressEntry[]>(() => undefined)} />
        </div>
    ),
};
