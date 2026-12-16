import { fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { addressUtils } from '../../utils';
import {
    AddressResolutionProvider,
    addressEntryKey,
    type IAddressEntry,
    useResolveAddress,
} from '../addressResolution';
import { AddressOutput } from './addressOutput';

// Safety behaviours of AddressOutput: warnings in the trigger, same-name matching, copying a label with its address.
describe('<AddressOutput /> safety', () => {
    const attacker = '0xd8da6bf26964af9d7eed9e03e53415d37aa96045';
    const yours = '0x1111111111111111111111111111111111111111';

    const entriesOf = (...rows: [string, IAddressEntry][]) =>
        new Map(rows.map(([address, entry]) => [addressEntryKey(address, 0), [entry]]));

    const renderWith = (entries: ReadonlyMap<string, readonly IAddressEntry[]>, node: ReactNode) =>
        render(<AddressResolutionProvider entries={entries}>{node}</AddressResolutionProvider>);

    it('never shows a name of yours copied by another workspace as the name: it is listed, with its warning', async () => {
        const user = userEvent.setup();
        const entries = entriesOf(
            [yours, { label: 'Treasury', source: 'workspace' }],
            [attacker, { label: 'Treasury', source: 'other-workspace', sourceLabel: 'Workspace C' }],
        );
        renderWith(entries, <AddressOutput address={attacker} />);

        expect(screen.queryByText('Treasury')).not.toBeInTheDocument();
        await user.hover(screen.getByRole('button', { name: addressUtils.truncateAddress(attacker) }));
        const popover = await screen.findByRole('tooltip');
        expect(within(popover).getByText('Treasury')).toBeInTheDocument();
        expect(within(popover).getByText('in Workspace C')).toBeInTheDocument();
        expect(within(popover).getByRole('img', { name: /You saved this name/ })).toBeInTheDocument();
    });

    it.each([
        ['double space', 'Main  Safe'],
        ['trailing space', 'Main Safe '],
        ['leading space', ' Main Safe'],
    ])('%s matches your name for same-name-as-yours', (_, name) => {
        const entries = entriesOf(
            [yours, { label: 'Main Safe', source: 'workspace' }],
            [attacker, { label: name, source: 'other-workspace', sourceLabel: 'Workspace C' }],
        );
        const { result } = renderHook(() => useResolveAddress(attacker), {
            wrapper: ({ children }) => (
                <AddressResolutionProvider entries={entries}>{children}</AddressResolutionProvider>
            ),
        });

        expect(result.current.names[0]).toMatchObject({ label: name, warnings: ['same-name-as-yours'] });
    });

    it('copying part of a label puts that part and the address on the clipboard', () => {
        renderWith(
            entriesOf([attacker, { label: 'Treasury', source: 'workspace' }]),
            <AddressOutput address={attacker} />,
        );
        const label = screen.getByText('Treasury');
        const range = document.createRange();
        range.setStart(label.firstChild as Text, 0);
        range.setEnd(label.firstChild as Text, 7);
        window.getSelection()?.removeAllRanges();
        window.getSelection()?.addRange(range);
        const data = { setData: jest.fn() };

        fireEvent.copy(label, { clipboardData: data });

        expect(data.setData).toHaveBeenCalledWith('text/plain', 'Treasur (0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045)');
    });

    it('a selection across two addresses is left to the browser', () => {
        const other = '0x2222222222222222222222222222222222222222';
        renderWith(
            entriesOf(
                [attacker, { label: 'Treasury', source: 'workspace' }],
                [other, { label: 'Ops', source: 'workspace' }],
            ),
            <>
                <AddressOutput address={attacker} />
                <AddressOutput address={other} />
            </>,
        );
        const range = document.createRange();
        range.setStartBefore(screen.getByText('Treasury'));
        range.setEndAfter(screen.getByText('Ops'));
        window.getSelection()?.removeAllRanges();
        window.getSelection()?.addRange(range);
        const data = { setData: jest.fn() };

        fireEvent.copy(screen.getByText('Treasury'), { clipboardData: data });

        expect(data.setData).not.toHaveBeenCalled();
    });
});
