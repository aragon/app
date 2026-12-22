import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import {
    AddressPickerProvider,
    AddressResolutionProvider,
    addressEntryKey,
    type IAddressEntry,
    type IAddressPickerContext,
} from '../../../core';
import { AddressInput, type IAddressInputResolvedValue } from './addressInput';

const meta: Meta<typeof AddressInput> = {
    title: 'Modules/AddressInput',
    component: AddressInput,
    parameters: {
        design: {
            type: 'figma',
            url: 'https://www.figma.com/file/P0GeJKqILL7UXvaqu5Jj7V/v1.1.0?type=design&node-id=8192-18146&mode=design&t=VfR81DAQucRS3iGm-4',
        },
    },
};

type Story = StoryObj<typeof AddressInput>;

/**
 * Default usage of the AddressInput component.
 */
export const Default: Story = {
    args: {
        placeholder: 'ENS or 0x …',
    },
    render: ({ onChange, onAccept, ...props }) => {
        const [value, setValue] = useState<string>();
        const [addressValue, setAddressValue] = useState<IAddressInputResolvedValue>();

        const stringAddressValue = addressValue == null ? 'undefined' : JSON.stringify(addressValue, null, 2);

        return (
            <div className="flex grow flex-col gap-2">
                <AddressInput onAccept={setAddressValue} onChange={setValue} value={value} {...props} />
                <code className="[word-break:break-word]">Address value: {stringAddressValue}</code>
            </div>
        );
    },
};

// The names the rows show, as the address book of an app gives them.
const pickerNames = new Map<string, IAddressEntry[]>([
    [
        addressEntryKey('0xAC6399087027F972e6D2AB830dC9b33CDa035642', 1),
        [{ label: 'Kofi (grants lead)', source: 'workspace' }],
    ],
    [
        addressEntryKey('0x865F1f2c83b0ee4a9116dA01BCc1e2661086E089', 1),
        [{ label: 'Treasury ops', source: 'workspace' }],
    ],
    [
        addressEntryKey('0x8AC8D965669201C92279Ef49bE1a5564b908Ee27', 1),
        [{ label: 'Audit desk', source: 'other-workspace', sourceLabel: 'Lumen Labs' }],
    ],
]);

const pickerExample: IAddressPickerContext = {
    groups: [
        {
            id: 'own',
            label: 'Meridian Ecosystem',
            info: 'Current workspace',
            isCurrent: true,
            rows: [
                { address: '0xAC6399087027F972e6D2AB830dC9b33CDa035642', chainId: 1 },
                { address: '0x865F1f2c83b0ee4a9116dA01BCc1e2661086E089', chainId: 1 },
            ],
        },
        {
            id: 'lumen',
            label: 'Lumen Labs',
            info: 'Other workspace',
            rows: [{ address: '0x8AC8D965669201C92279Ef49bE1a5564b908Ee27', chainId: 1 }],
        },
    ],
    recent: {
        rows: [{ address: '0x697D04244eDA05202C0c06AEA0bfEcED540Eb42d', chainId: 1 }],
        onRecord: () => undefined,
        onRemove: () => undefined,
    },
    onAdd: (value) => Promise.resolve(value.address),
};

/**
 * With an `AddressPickerProvider`, the field opens a list of recent and saved addresses to pick from, filtered as you
 * type. `hidePicker` keeps a field plain.
 */
export const WithPicker: Story = {
    args: {
        placeholder: 'Search by name, ENS or address',
    },
    render: ({ onChange, onAccept, ...props }) => {
        const [value, setValue] = useState<string>();

        return (
            <AddressResolutionProvider entries={pickerNames}>
                <AddressPickerProvider value={pickerExample}>
                    <AddressInput chainId={1} onChange={setValue} value={value} {...props} />
                </AddressPickerProvider>
            </AddressResolutionProvider>
        );
    },
};

export default meta;
