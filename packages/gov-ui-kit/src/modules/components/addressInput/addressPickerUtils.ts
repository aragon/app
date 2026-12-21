import type { IAddressPickerGroup, IAddressPickerRow } from '../../../core';

export type AddressPickerItemKind = 'row' | 'recent' | 'address' | 'ens' | 'add';

export interface IAddressPickerItem {
    /**
     * Unique key of the item in the list.
     */
    key: string;
    /**
     * Kind of item: a saved row, a recent address, the typed address, the address of a typed ENS name, or the "Add
     * address" action.
     */
    kind: AddressPickerItemKind;
    /**
     * The address the item picks; none for the "Add address" action.
     */
    address?: string;
    /**
     * The name the item shows: the address book's name of a row, or the typed ENS name.
     */
    name?: string;
}

export interface IAddressPickerSection {
    /**
     * Unique id of the section.
     */
    id: string;
    /**
     * Title of the section; none for the typed results and the action at the top and bottom of the list.
     */
    label?: string;
    /**
     * Short text after the title.
     */
    info?: string;
    /**
     * Items of the section.
     */
    items: IAddressPickerItem[];
}

export interface IAddressPickerTextPart {
    /**
     * A piece of the text.
     */
    text: string;
    /**
     * The piece is the searched text.
     */
    isHit: boolean;
}

export interface IBuildAddressPickerSectionsParams {
    /**
     * Groups of rows, already for the network of the field, with the names they show.
     */
    groups: Array<
        Omit<IAddressPickerGroup, 'rows'> & {
            /**
             * The group of the recent addresses: its items can be removed.
             */
            isRecent?: boolean;
            rows: Array<IAddressPickerRow & { shownName?: string }>;
        }
    >;
    /**
     * Text typed in the field.
     */
    query: string;
    /**
     * The typed text as a valid address in checksum format, if it is one.
     */
    typedAddress?: string;
    /**
     * The typed ENS name and its address, once resolved.
     */
    ens?: { name: string; address: string };
    /**
     * Adds an "Add address" action at the end of the list while typing.
     */
    canAdd: boolean;
}

/**
 * Most rows a group lists; the others are found by typing.
 */
export const maxRowsPerGroup = 200;

const isSameAddress = (first?: string, second?: string) =>
    first != null && second != null && first.toLowerCase() === second.toLowerCase();

class AddressPickerUtils {
    /**
     * The hex part of the query, lowercase without 0x, when it is three hex characters or more: an address is found by
     * it. Empty otherwise.
     */
    getHexQuery = (query: string): string => {
        const hex = query.trim().toLowerCase().replace(/^0x/, '');
        return hex.length >= 3 && /^[0-9a-f]+$/.test(hex) ? hex : '';
    };

    /**
     * A row matches the query by the name it shows, or by its address for three or more hex characters.
     */
    matches = (row: { address: string; shownName?: string }, query: string): boolean => {
        const text = query.trim().toLowerCase();

        if (text.length === 0) {
            return true;
        }

        const hex = this.getHexQuery(text);
        const matchesName = row.shownName?.toLowerCase().includes(text) ?? false;
        const matchesAddress = hex.length > 0 && row.address.toLowerCase().includes(hex);

        return matchesName || matchesAddress;
    };

    /**
     * Splits a text around the first occurrence of the searched text, ignoring case: plain text, never a pattern.
     */
    splitHit = (text: string, search: string): IAddressPickerTextPart[] => {
        const index = search.length > 0 ? text.toLowerCase().indexOf(search.toLowerCase()) : -1;

        if (index < 0) {
            return [{ text, isHit: false }];
        }

        const end = index + search.length;
        const parts = [
            { text: text.slice(0, index), isHit: false },
            { text: text.slice(index, end), isHit: true },
            { text: text.slice(end), isHit: false },
        ];

        return parts.filter((part) => part.text.length > 0);
    };

    /**
     * Keeps the rows of a network: the rows of that network and the rows for every network (0), one per address, the
     * one of that network first.
     */
    forNetwork = <TRow extends IAddressPickerRow>(rows: readonly TRow[], chainId: number): TRow[] => {
        const byAddress = new Map<string, TRow>();

        for (const row of rows) {
            if (row.chainId !== chainId && row.chainId !== 0) {
                continue;
            }

            const key = row.address.toLowerCase();
            const current = byAddress.get(key);

            if (current == null || (current.chainId === 0 && row.chainId === chainId)) {
                byAddress.set(key, row);
            }
        }

        return [...byAddress.values()];
    };

    /**
     * The sections of the list: the typed address and the typed ENS name when no row holds them, then the groups
     * filtered by the query, then the "Add address" action while typing. Empty sections are left out.
     */
    buildSections = (params: IBuildAddressPickerSectionsParams): IAddressPickerSection[] => {
        const { groups, query, typedAddress, ens, canAdd } = params;
        const isTyping = query.trim().length > 0;
        const allRows = groups.flatMap((group) => group.rows);
        const isListed = (address: string) => allRows.some((row) => isSameAddress(row.address, address));

        const sections: IAddressPickerSection[] = [];

        if (isTyping && typedAddress != null && !isListed(typedAddress)) {
            sections.push({
                id: 'address',
                items: [{ key: `address-${typedAddress}`, kind: 'address', address: typedAddress }],
            });
        }

        if (isTyping && ens != null && !isListed(ens.address)) {
            sections.push({
                id: 'ens',
                items: [{ key: `ens-${ens.address}`, kind: 'ens', address: ens.address, name: ens.name }],
            });
        }

        // A row holding the address of the typed ENS name shows whatever its name: it stands for the ENS row it hides.
        const isEnsAddress = (address: string) => ens != null && isSameAddress(address, ens.address);

        for (const group of groups) {
            const items = group.rows
                .filter((row) => this.matches(row, query) || isEnsAddress(row.address))
                .slice(0, maxRowsPerGroup)
                .map<IAddressPickerItem>((row) => ({
                    key: `${group.id}-${row.address}`,
                    kind: group.isRecent ? 'recent' : 'row',
                    address: row.address,
                    name: row.shownName,
                }));

            sections.push({ id: group.id, label: group.label, info: group.info, items });
        }

        // No "Add address" for an address the current workspace names already: the typed address, the address of the
        // typed ENS name, or a piece of an address (0x and 3 or more hex characters) that one of its addresses holds.
        const currentRows = groups.filter((group) => group.isCurrent).flatMap((group) => group.rows);
        const typedOrEnsAddress = typedAddress ?? ens?.address;
        const isPieceOfAddress = /^0x[0-9a-f]{3,}$/i.test(query.trim());
        const isNamedHere = currentRows.some((row) =>
            typedOrEnsAddress != null
                ? isSameAddress(row.address, typedOrEnsAddress)
                : isPieceOfAddress && this.matches(row, query),
        );

        if (isTyping && canAdd && !isNamedHere) {
            sections.push({ id: 'add', items: [{ key: 'add', kind: 'add' }] });
        }

        return sections.filter((section) => section.items.length > 0);
    };
}

export const addressPickerUtils = new AddressPickerUtils();
