import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { zeroAddress } from 'viem';
import { generateSafeMultisigTransaction } from '@/plugins/safeMultisigPlugin/testUtils';
import { mockTranslations } from '@/test/utils';
import { safeTransactionEnvelopeUtils } from '../safeTransactionEnvelopeUtils';
import { safeTransactionDetailsUtils } from './safeTransactionDetailsUtils';

describe('safeTransactionDetails utils', () => {
    const safeAddress = '0xeB88A1D01306Bd9d8442673ee78770f2665B008F';
    const transaction = generateSafeMultisigTransaction({
        nonce: '12',
        to: safeAddress,
        safeTxGas: '150000',
        baseGas: '50000',
        gasPrice: '7',
        gasToken: zeroAddress,
        refundReceiver: '0xe5e5f0c2e1b5f1b8f2c0a1d3a4b5c6d7e8f90123',
        safeTxHash: `0x${'ab'.repeat(32)}`,
    });

    const getRows = (safeVersion: string | null) =>
        safeTransactionDetailsUtils.getRows({
            transaction,
            safeAddress,
            safeVersion,
            chainId: 1,
            t: mockTranslations.tMock,
        });

    const getTerms = (safeVersion: string | null) =>
        getRows(safeVersion).map(({ term }) =>
            term?.toString().split('.').at(-1),
        );

    it('lists each field and hash of the transaction next to its name', () => {
        const { domainHash, messageHash } =
            safeTransactionEnvelopeUtils.getVerificationHashes({
                transaction,
                safeAddress,
                safeVersion: '1.4.1',
                chainId: BigInt(1),
            });
        const shorten = (hash = '') => hash.slice(0, 6);

        render(
            <GukModulesProvider>
                {getRows('1.4.1').map(({ term, definition }) => (
                    <div data-testid={term} key={term}>
                        {definition}
                    </div>
                ))}
            </GukModulesProvider>,
        );

        const expected = {
            nonce: '12',
            safeTxGas: '150000',
            baseGas: '50000',
            gasPrice: '7',
            gasToken: '0x0000',
            refundReceiver: /0xe5e5/i,
            domainHash: shorten(domainHash),
            messageHash: shorten(messageHash),
            safeTxHash: '0xabab',
        };
        expect(getTerms('1.4.1')).toEqual(Object.keys(expected));

        for (const [field, value] of Object.entries(expected)) {
            expect(
                screen.getByTestId(`app.safe.safeTransactionDetails.${field}`),
            ).toHaveTextContent(value);
        }
    });

    it.each([null, '1.1.1'])(
        'leaves out the domain and message hashes of a Safe of version %s, which cannot be computed',
        (version) => {
            const terms = getTerms(version);

            expect(terms).not.toContain('domainHash');
            expect(terms).not.toContain('messageHash');
            expect(terms).toContain('safeTxHash');
        },
    );
});
