/*
 * The app's own views of an action, for the read-only action cards (ProposalActions.Item of the kit).
 * apps/app registers a view per action type (actionViewRegistry): an action that has one opens on it, the "Basic"
 * view, and offers "Decoded" and "Raw" under "View action as". Here: Transfer and TransferNative, which show the
 * kit's AssetTransfer (apps/app/src/actions/core/withdrawToken).
 *
 *   <x-import component-from-global-scope="ActionViews.Item" action="{{action}}" chain-id="{{one}}" index="{{zero}}"></x-import>
 *
 * takes the props of GovUiKit.ProposalActions.Item. A transfer of a token this file does not know keeps the decoded view.
 */
window.ActionViews = (() => {
    const ETH = { name: 'Ether', symbol: 'ETH', decimals: 18, price: 3148.62, logo: 'assets/mock/token/eth.svg', address: '0x0000000000000000000000000000000000000000' };
    const TOKENS = {
        '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48': { name: 'USD Coin', symbol: 'USDC', decimals: 6, price: 1, logo: 'assets/mock/token/usdc.svg' },
        '0x6b175474e89094c44da98b954eedeac495271d0f': { name: 'Dai Stablecoin', symbol: 'DAI', decimals: 18, price: 1, logo: 'assets/mock/token/dai.svg' },
        '0xc6cf3058f8fd5eb7074109b3b531364a4af59dae': { name: 'Meridian', symbol: 'MRD', decimals: 18, price: 0.84, logo: 'assets/mock/token/mrd.svg' },
        '0x384915d45e1807d6d3875540263d2801b9309e70': { name: 'Northstar', symbol: 'NSP', decimals: 18, price: 0.42, logo: 'assets/mock/token/nsp.svg' },
    };
    // amount in the token's smallest unit -> decimal text (formatUnits)
    const units = (amount, decimals) => {
        const s = String(BigInt(amount)).padStart(decimals + 1, '0');
        const frac = s.slice(s.length - decimals).replace(/0+$/, '');
        return s.slice(0, s.length - decimals) + (frac ? '.' + frac : '');
    };
    // { token, receiver, amount } of a transfer action, or null
    const transferOf = (action) => {
        if (!action) return null;
        try {
            const native = action.type === 'TransferNative' || (action.type === 'Transfer' && (action.data || '0x') === '0x');
            if (native) return { token: ETH, receiver: action.to, amount: units(action.value || '0', 18) };
            if (action.type !== 'Transfer') return null;
            const token = TOKENS[String(action.to).toLowerCase()];
            const params = (action.inputData && action.inputData.parameters) || [];
            if (!token || params.length < 2) return null;
            return { token: { ...token, address: action.to }, receiver: params[0].value, amount: units(params[1].value, token.decimals) };
        } catch (e) { return null; }
    };
    const TransferDetails = ({ action, chainId }) => {
        const t = transferOf(action);
        if (!t) return null;
        return React.createElement(GovUiKit.AssetTransfer, {
            sender: { address: action.from }, recipient: { address: t.receiver }, assetName: t.token.name, assetSymbol: t.token.symbol,
            assetAmount: t.amount, assetFiatPrice: t.token.price, assetIconSrc: t.token.logo, assetAddress: t.token.address, chainId,
        });
    };
    const Item = (props) => React.createElement(GovUiKit.ProposalActions.Item, transferOf(props.action) ? { ...props, CustomComponent: TransferDetails } : props);
    return { Item, TransferDetails, transferOf };
})();
