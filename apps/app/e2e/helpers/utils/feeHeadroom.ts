interface Eip1193Provider {
    request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
}

/**
 * Browser init script for the BV context. On Sepolia MetaMask prices a transaction at `eth_gasPrice`
 * with no headroom, so the transaction falls below the base fee as soon as blocks fill up and stays
 * in the mempool. This gives every transaction the page sends a max fee of twice the latest base fee
 * plus the tip, which MetaMask takes as the site's suggested fees. Runs in the page, so it must not
 * reference anything outside its own body.
 */
export function addFeeHeadroom() {
    const sendMethods = ['eth_sendTransaction', 'wallet_sendTransaction'];
    const patched = new WeakSet<object>();

    const patch = (provider: Eip1193Provider | undefined) => {
        if (provider == null || patched.has(provider)) {
            return;
        }
        patched.add(provider);
        const request = provider.request.bind(provider);

        const withFees = async (tx: Record<string, unknown>) => {
            const block = (await request({
                method: 'eth_getBlockByNumber',
                params: ['latest', false],
            })) as { baseFeePerGas?: string } | null;
            if (block?.baseFeePerGas == null) {
                return tx;
            }
            const tip = BigInt(
                (await request({
                    method: 'eth_maxPriorityFeePerGas',
                })) as string,
            );
            const maxFee = BigInt(block.baseFeePerGas) * BigInt(2) + tip;

            return {
                ...tx,
                maxFeePerGas: `0x${maxFee.toString(16)}`,
                maxPriorityFeePerGas: `0x${tip.toString(16)}`,
            };
        };

        provider.request = async (args) => {
            const [tx, ...rest] = args.params ?? [];
            const isPricedByWallet =
                sendMethods.includes(args.method) &&
                tx != null &&
                typeof tx === 'object' &&
                !('gasPrice' in tx || 'maxFeePerGas' in tx);
            if (!isPricedByWallet) {
                return request(args);
            }
            // On a failed fee read the transaction goes out as the page sent it.
            const priced = await withFees(tx as Record<string, unknown>).catch(
                () => tx,
            );

            return request({ ...args, params: [priced, ...rest] });
        };
    };

    const patchGlobal = () =>
        patch((window as Window & { ethereum?: Eip1193Provider }).ethereum);

    window.addEventListener('eip6963:announceProvider', (event) =>
        patch(
            (event as CustomEvent<{ provider?: Eip1193Provider }>).detail
                ?.provider,
        ),
    );
    window.addEventListener('ethereum#initialized', patchGlobal);
    window.addEventListener('DOMContentLoaded', patchGlobal);
    patchGlobal();
}
