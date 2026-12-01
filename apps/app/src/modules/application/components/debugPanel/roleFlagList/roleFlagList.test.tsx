import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { IRoleFlag } from '../../../utils/roleFlagUtils';
import { roleFlagUtils } from '../../../utils/roleFlagUtils';
import { RoleFlagList } from './roleFlagList';

describe('<RoleFlagList /> component', () => {
    const generateFlag = (flag?: Partial<IRoleFlag>): IRoleFlag => ({
        id: 'flag-1',
        createdAt: '2026-11-30T12:00:00.000Z',
        url: 'https://app.aragon.org/dao/ethereum-mainnet/0x1/dashboard',
        pathname: '/dao/ethereum-mainnet/0x1/dashboard',
        cssPath: 'main > p',
        text: 'Hello world',
        classList: ['type-body--unstepped'],
        viewportWidth: 1280,
        previewModes: {},
        currentRoles: {
            colour: [],
            text: ['type: body (exception: unstepped)'],
            spacing: [],
        },
        intendedRoles: { text: 'supporting' },
        note: 'Too large next to the label',
        ...flag,
    });

    afterEach(() => {
        roleFlagUtils.clearFlags();
        jest.restoreAllMocks();
    });

    it('shows the count and each flag with its page, change and note', () => {
        roleFlagUtils.addFlag(generateFlag());
        render(<RoleFlagList />);

        expect(screen.getByText('Flags (1)')).toBeInTheDocument();
        expect(
            screen.getByText('Page: /dao/ethereum-mainnet/0x1/dashboard'),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                'Text: type: body (exception: unstepped) → supporting',
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByText('Too large next to the label'),
        ).toBeInTheDocument();
    });

    it('updates when a flag is saved elsewhere, and removes one', async () => {
        render(<RoleFlagList />);
        expect(screen.getByText('Flags (0)')).toBeInTheDocument();
        expect(screen.getByText('No flags yet')).toBeInTheDocument();

        act(() => {
            roleFlagUtils.addFlag(generateFlag());
            roleFlagUtils.addFlag(generateFlag({ id: 'flag-2', note: '' }));
        });
        expect(screen.getByText('Flags (2)')).toBeInTheDocument();

        await userEvent.click(
            screen.getAllByRole('button', { name: 'Remove' })[0],
        );

        expect(roleFlagUtils.getFlags().map(({ id }) => id)).toEqual([
            'flag-2',
        ]);
    });

    it('removes every flag once confirmed', async () => {
        jest.spyOn(window, 'confirm').mockReturnValue(true);
        roleFlagUtils.addFlag(generateFlag());
        render(<RoleFlagList />);

        await userEvent.click(
            screen.getByRole('button', { name: 'Remove all' }),
        );

        expect(roleFlagUtils.getFlags()).toEqual([]);
    });

    it('copies the Markdown and downloads the JSON on export', async () => {
        const flag = generateFlag();
        roleFlagUtils.addFlag(flag);
        const writeText = jest.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, 'clipboard', {
            value: { writeText },
            configurable: true,
        });
        const createObjectURL = jest.fn(() => 'blob:flags');
        Object.assign(URL, { createObjectURL, revokeObjectURL: jest.fn() });
        const clickSpy = jest
            .spyOn(HTMLAnchorElement.prototype, 'click')
            .mockImplementation(() => undefined);
        render(<RoleFlagList />);

        await userEvent.click(screen.getByRole('button', { name: 'Export' }));

        expect(writeText).toHaveBeenCalledWith(
            roleFlagUtils.toMarkdown([flag]),
        );
        expect(createObjectURL).toHaveBeenCalled();
        expect(clickSpy).toHaveBeenCalled();
        expect(screen.getByRole('status')).toHaveTextContent(
            'Copied to clipboard and downloaded',
        );
    });

    it('disables export and remove all without flags', () => {
        render(<RoleFlagList />);

        expect(screen.getByRole('button', { name: 'Export' })).toBeDisabled();
        expect(
            screen.getByRole('button', { name: 'Remove all' }),
        ).toBeDisabled();
    });
});
