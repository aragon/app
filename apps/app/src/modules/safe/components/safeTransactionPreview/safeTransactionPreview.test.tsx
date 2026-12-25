import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { generateSafeMultisigTransaction } from '@/plugins/safeMultisigPlugin/testUtils';
import { Network } from '@/shared/api/daoService';
import { SafeTransactionWarning } from '../../utils/safeTransactionWarningUtils';
import {
    type ISafeTransactionPreviewProps,
    SafeTransactionPreview,
} from './safeTransactionPreview';

describe('<SafeTransactionPreview /> component', () => {
    const transaction = generateSafeMultisigTransaction({
        nonce: '43',
        submissionDate: '2024-12-24T10:30:00.000Z',
    });

    const createTestComponent = (
        props?: Partial<ISafeTransactionPreviewProps>,
    ) => {
        const completeProps: ISafeTransactionPreviewProps = {
            network: Network.ETHEREUM_SEPOLIA,
            safeAddress: '0x0000000000000000000000000000000000000001',
            isRejection: false,
            isDraft: false,
            warnings: [],
            ...props,
        };

        return (
            <GukModulesProvider>
                <SafeTransactionPreview {...completeProps} />
            </GukModulesProvider>
        );
    };

    it('shows a queued transaction with its nonce, date and status', () => {
        render(createTestComponent({ transaction }));

        expect(screen.getByText('#43')).toBeInTheDocument();
        expect(screen.getByText(/December 24, 2024/)).toBeInTheDocument();
        expect(screen.getByText(/status.active/)).toBeInTheDocument();
    });

    it('shows a draft without a date', () => {
        render(createTestComponent({ transaction, isDraft: true }));

        expect(screen.getByText('#43')).toBeInTheDocument();
        expect(screen.queryByText(/2024/)).not.toBeInTheDocument();
        expect(screen.getByText(/status.draft/)).toBeInTheDocument();
    });

    it('names a rejection, with its date once queued', () => {
        const { rerender } = render(
            createTestComponent({
                transaction,
                isRejection: true,
                isDraft: true,
            }),
        );
        expect(
            screen.getByText('app.safe.safeTransactionPreview.rejection'),
        ).toBeInTheDocument();

        rerender(createTestComponent({ transaction, isRejection: true }));
        expect(
            screen.getByText(/rejectionWithDate.*December 24, 2024/),
        ).toBeInTheDocument();
    });

    it('explains the warnings about the transaction and marks it with them', () => {
        const { rerender } = render(createTestComponent({ transaction }));
        expect(screen.queryByRole('img')).not.toBeInTheDocument();

        rerender(
            createTestComponent({
                transaction,
                warnings: [
                    SafeTransactionWarning.EXTERNAL_CODE,
                    SafeTransactionWarning.LIKELY_TO_FAIL,
                ],
            }),
        );

        expect(screen.getByText(/externalCode.title/)).toBeInTheDocument();
        expect(screen.getByText(/likelyToFail.title/)).toBeInTheDocument();
        expect(
            screen.getByText(/likelyToFail.description/),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('img', {
                name: /externalCode.label.*likelyToFail.label/,
            }),
        ).toBeInTheDocument();
    });
});
