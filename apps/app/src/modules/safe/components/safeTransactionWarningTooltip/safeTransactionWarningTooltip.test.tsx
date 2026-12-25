import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { SafeTransactionWarning } from '../../utils/safeTransactionWarningUtils';
import {
    type ISafeTransactionWarningTooltipProps,
    SafeTransactionWarningTooltip,
} from './safeTransactionWarningTooltip';

describe('<SafeTransactionWarningTooltip /> component', () => {
    const createTestComponent = (
        props?: Partial<ISafeTransactionWarningTooltipProps>,
    ) => {
        const completeProps: ISafeTransactionWarningTooltipProps = {
            warnings: [
                SafeTransactionWarning.INCOMPLETE_ACTION,
                SafeTransactionWarning.LIKELY_TO_FAIL,
            ],
            ...props,
        };

        return <SafeTransactionWarningTooltip {...completeProps} />;
    };

    const label =
        'app.safe.safeTransactionWarning.incompleteAction.label. app.safe.safeTransactionWarning.likelyToFail.label';

    it('names every warning on hover of the warning icon', async () => {
        render(createTestComponent());
        await userEvent.hover(screen.getByRole('img', { name: label }));

        expect(await screen.findByRole('tooltip')).toHaveTextContent(label);
    });

    it('explains the given element instead of an icon', async () => {
        render(
            createTestComponent({
                children: <button type="button">approve</button>,
            }),
        );
        expect(screen.queryByRole('img')).not.toBeInTheDocument();
        await userEvent.hover(screen.getByRole('button', { name: 'approve' }));

        expect(await screen.findByRole('tooltip')).toHaveTextContent(label);
    });
});
