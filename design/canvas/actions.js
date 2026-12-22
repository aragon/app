/*
 * The actions of the "Add actions" steps, shared by Create a proposal and Create a Safe transaction: what the action
 * composer offers, the state of each action added, its validation, its calldata, and the JSON file it can be saved to
 * and read from. The parts ActionComposer and ActionsEditor draw it; a wizard holds the state:
 *
 *   this.state = { ...AppActions.initialState(), … };
 *   this.actions = AppActions.controller(this, 'dao' | 'safe');   // callbacks and view for the parts and the footer
 *
 * Sources (apps/app): modules/governance/components/actionComposer (actionComposerUtils: the entries and their order),
 * hooks/useProposalActionsEditor, utils/proposalActionsImportExportUtils (file format and error texts), actions/safe
 * (the Safe's owner actions), plugins/tokenPlugin/utils/tokenActionUtils (Mint, Update settings).
 * No backend: contracts always verify as the sample contract, ENS is answered by address-book.js, and the calldata of
 * a metadata action is a placeholder (the app pins the metadata to IPFS first).
 */
window.AppActions = (() => {
    const DAO = '0xC8C322384903eE8f11F511b71d0504237886BCde';
    const SAFE = '0x515feC2E8F6553948b1D57C14c1243a1405C02e2';
    const MRD = '0xc6CF3058f8fd5eB7074109b3B531364A4aF59dAE'.toLowerCase();
    const PLUGIN = '0xa1479b0d2d7a8d2e0b64a2d5a1f6c8f3c9b78fda';
    const ZERO = '0x0000000000000000000000000000000000000000';
    const SENTINEL = '0x0000000000000000000000000000000000000001';
    const ETH = '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee';
    const HARBOR_ROUTER = '0x4b3f5d1a0c8e7d2b9a6f1e3c5d7b9a0c2e4f6a8b';
    const USDC = { symbol: 'USDC', name: 'USD Coin', logo: 'assets/mock/token/usdc.svg', address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', balance: 185000, price: 1, decimals: 6 };
    const TOKENS = {
        dao: [
            { ...USDC, balance: 1852340.55 },
            { symbol: 'ETH', name: 'Ether', logo: 'assets/mock/token/eth.svg', address: ETH, balance: 418.274, price: 3148.62, decimals: 18 },
            { symbol: 'MRD', name: 'Meridian', logo: 'assets/mock/token/mrd.svg', address: MRD, balance: 1100000, price: 0.84, decimals: 18 },
        ],
        safe: [
            USDC,
            { symbol: 'ETH', name: 'Ether', logo: 'assets/mock/token/eth.svg', address: ETH, balance: 42.5, price: 3148.62, decimals: 18 },
            { symbol: 'NSP', name: 'Northstar', logo: 'assets/mock/token/nsp.svg', address: '0x384915d45e1807d6d3875540263d2801b9309e70', balance: 750000, price: 0.42, decimals: 18 },
        ],
    };
    // The Safe's owners (3 of 5), as on its account page.
    const OWNERS = [
        { address: '0x9CB2A4c4d6169507A60086dBDB9616eCFf27D98A', ens: 'nadia.eth' },
        { address: '0x826e7eB63D237333d9063DC74E7Ce8e222B0FC05', ens: 'lenaweber.eth' },
        { address: '0xac6399087027f972e6d2ab830dc9b33cda035642', ens: 'kofi-mensah.eth' },
        { address: '0xcdc7d3f9b0174765aaf7be715f9c357c663a1c81' },
        { address: '0xb5553de315e0edf504d9150af82dafa5c4667fa6' },
    ];
    const THRESHOLD = 3;
    const URL_RE = /^(https?:\/\/)?(([\da-zA-Z-]+\.)+[a-zA-Z]{2,})(\/[^\s?#]*)?(\?[^\s#]*)?(#[^\s]*)?$/;
    const same = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();
    const short = (a) => a.slice(0, 6).toLowerCase() + '…' + a.slice(-4).toLowerCase();

    // ---- what the composer offers ----
    // In the app's order: the entries with no contract, the imported contracts, the account's own contracts.
    const ADD_CONTRACT = { id: 'contract', kind: 'contract', name: 'Add contract address', icon: 'PLUS', alwaysVisible: true, closesMenu: true };
    const TRANSFER_TO = { id: 'transfer-to', kind: 'transfer-to', name: 'Transfer to this address', icon: 'APP_TRANSACTIONS', onlyForAddress: true };
    const TRANSFER = { id: 'transfer', kind: 'transfer', name: 'Transfer', icon: 'APP_TRANSACTIONS' };
    const ENTRIES = [
        { id: 'connect', kind: 'connect', name: 'WalletConnect', icon: 'BLOCKCHAIN_WALLETCONNECT', closesMenu: true },
        { id: 'upload', kind: 'upload', name: 'Upload actions from a JSON file', icon: 'WITHDRAW', closesMenu: true },
    ];
    const CONTRACT_GROUP = {
        name: 'USD Coin', address: USDC.address,
        items: [
            { id: 'usdc-transfer', kind: 'token-transfer', name: 'transfer', icon: 'SLASH', info: '0xa9059cbb' },
            { id: 'usdc-approve', kind: 'approve', name: 'approve', icon: 'SLASH', info: '0x095ea7b3' },
            { id: 'usdc-raw', kind: 'raw', name: 'Enter raw calldata', icon: 'BLOCKCHAIN_SMARTCONTRACT' },
        ],
    };
    const ACCOUNT_GROUPS = {
        dao: [
            { name: 'DAO', address: DAO, items: [{ id: 'dao-metadata', kind: 'dao-metadata', name: 'Set metadata', icon: 'SETTINGS', info: '0xee57e36f' }] },
            { name: 'Meridian', address: MRD, items: [{ id: 'mint', kind: 'mint', name: 'Mint', icon: 'SETTINGS', info: '0x40c10f19' }] },
            {
                name: 'Meridian Token Voting', address: PLUGIN,
                items: [
                    { id: 'settings', kind: 'settings', name: 'Update settings', icon: 'SETTINGS', info: '0x0dfb278e' },
                    { id: 'plugin-metadata', kind: 'plugin-metadata', name: 'Set metadata', icon: 'SETTINGS', info: '0xee57e36f' },
                ],
            },
        ],
        safe: [
            {
                name: 'Safe', address: SAFE,
                items: [
                    { id: 'add-owner', kind: 'add-owner', name: 'Add owner', icon: 'PLUS', info: '0x0d582f13' },
                    { id: 'remove-owner', kind: 'remove-owner', name: 'Remove owner', icon: 'MINUS', info: '0xf8dc5dd9' },
                    { id: 'swap-owner', kind: 'swap-owner', name: 'Swap owner', icon: 'RELOAD', info: '0xe318b52b' },
                ],
            },
        ],
    };
    // picksOnly: the composer of "Specific actions" (create process) picks functions: no transfer, file, WalletConnect or raw calldata.
    const menuGroups = ({ account = 'dao', contract = false, picksOnly = false } = {}) => {
        const imported = contract ? [{ ...CONTRACT_GROUP, items: CONTRACT_GROUP.items.filter((it) => !picksOnly || it.kind !== 'raw') }] : [];
        const first = picksOnly ? [ADD_CONTRACT] : [ADD_CONTRACT, TRANSFER_TO, ...ENTRIES, TRANSFER];
        return [{ name: null, items: first }, ...imported, ...ACCOUNT_GROUPS[account]].map((g) => ({ ...g, info: g.address ? short(g.address) : undefined }));
    };
    // The address of a text: an address with a right checksum, or an ENS name that leads to one (address-book.js).
    const addressIn = (text) => {
        const address = isAddress(text) ? String(text).trim() : window.AddressBook && window.AddressBook.addressOf(text);
        return address ? window.GovUiKit.addressUtils.getChecksum(address) : null;
    };
    const isAddress = (v) => window.GovUiKit.addressUtils.isAddress(String(v || '').trim(), { strict: true });

    // ---- one action ----
    let uid = 0;
    const base = (kind) => ({ id: 'n' + ++uid, kind });
    const recipientFields = (address) => ({ recipient: address || '', accepted: address || null });
    const metadata = (target) =>
        target === 'dao'
            ? { target, name: 'Meridian DAO', description: 'Meridian is a community-owned protocol for cross-chain liquidity routing. MRD holders steer the treasury, fund public goods across the ecosystem and set the protocol roadmap through open, on-chain governance.', resources: [] }
            : { target, name: 'Meridian Token Voting', processKey: 'MGP', description: '', resources: [] };
    const NAMES = {};
    [ADD_CONTRACT, TRANSFER, ...CONTRACT_GROUP.items, ...ACCOUNT_GROUPS.dao.flatMap((g) => g.items), ...ACCOUNT_GROUPS.safe[0].items].forEach((it) => {
        NAMES[it.kind] = it.name;
    });
    NAMES['transfer-to'] = 'Transfer';
    const call = (extra) => ({ ...base('call'), to: USDC.address, contract: 'USD Coin', fn: 'approve', selector: '0x095ea7b3', value: '0', data: '0x095ea7b3',
        params: [{ name: 'spender', type: 'address', value: '' }, { name: 'value', type: 'uint256', value: '' }], ...extra });
    const create = (kind, query, list) => {
        const safe = ownersAt(list, list.length);
        switch (kind) {
            case 'transfer':
                return { ...base('transfer'), asset: null, amount: '', ...recipientFields() };
            case 'transfer-to':
                return { ...base('transfer'), asset: null, amount: '', ...recipientFields(window.GovUiKit.addressUtils.getChecksum(query.trim())) };
            case 'token-transfer':
                return call({ fn: 'transfer', selector: '0xa9059cbb', data: '0xa9059cbb', params: [{ name: 'to', type: 'address', value: '' }, { name: 'value', type: 'uint256', value: '' }] });
            case 'approve':
                return call();
            case 'raw':
                return call({ fn: undefined, selector: undefined, data: '', params: null, raw: true });
            case 'mint':
                return { ...base('mint'), amount: '', ...recipientFields() };
            case 'dao-metadata':
                return { ...base('metadata'), ...metadata('dao') };
            case 'plugin-metadata':
                return { ...base('metadata'), ...metadata('plugin') };
            case 'settings':
                return { ...base('settings'), support: 50, participation: 15, days: 5, hours: 0, minutes: 0, mode: 'early', eligible: 'members', minPower: '1000' };
            case 'add-owner':
                return { ...base('add-owner'), ...recipientFields(), threshold: safe.threshold };
            case 'remove-owner':
                return { ...base('remove-owner'), owner: null, threshold: Math.min(safe.threshold, safe.owners.length - 1) };
            case 'swap-owner':
                return { ...base('swap-owner'), owner: null, ...recipientFields() };
            default:
                return null;
        }
    };

    // The Safe's owners and threshold an action starts from: the owner actions before it have run.
    const ownersAt = (list, index) =>
        list.slice(0, index).reduce(
            ({ owners, threshold }, a) => {
                const added = a.accepted ? { address: a.accepted, ens: a.ens } : null;
                if (a.kind === 'add-owner' && added) {
                    return { owners: [added, ...owners], threshold: a.threshold };
                }
                if (a.kind === 'remove-owner' && a.owner) {
                    return { owners: owners.filter((o) => !same(o.address, a.owner.address)), threshold: a.threshold };
                }
                if (a.kind === 'swap-owner' && a.owner && added) {
                    return { owners: owners.map((o) => (same(o.address, a.owner.address) ? added : o)), threshold };
                }
                return { owners, threshold };
            },
            { owners: OWNERS, threshold: THRESHOLD },
        );

    // The kit's own fields of a contract call live in the react-hook-form of ActionsEditor; it leaves its values here.
    const callValues = (a) => {
        const form = window.__actionsForm;
        const all = form ? form.getValues() : window.__actionsFormValues || {};
        return (all.actions || {})[a.id] || {};
    };
    const callParams = (a) => (a.params || []).map((p, i) => ((callValues(a).inputData || {}).parameters || [])[i]?.value ?? p.value);

    // ---- validation: field → message, as the app words them (app.shared.formField.error) ----
    const errorsOf = (a, list, index) => {
        const e = {};
        // The field holds an address only once it is accepted, so an unfinished one counts as missing.
        const address = (label) => (a.accepted ? null : label + ' is mandatory.');
        const amount = (label, decimals) => {
            if (a.amount === '' || a.amount == null) {
                return label + ' is mandatory.';
            }
            const tooFine = (String(a.amount).split('.')[1] || '').length > decimals;
            return Number.parseFloat(a.amount) > 0 && !tooFine ? null : label + ' is invalid.';
        };
        // An owner to add, as the Safe contract checks it (safeNewOwnerField.tsx).
        const newOwner = () => {
            if (!a.accepted) {
                return a.recipient.trim() === '' ? 'New owner is mandatory.' : 'Address is not valid.';
            }
            if ([ZERO, SENTINEL, SAFE].some((reserved) => same(reserved, a.accepted))) {
                return "This address can't be an owner of the Safe.";
            }
            return ownersAt(list, index).owners.some((o) => same(o.address, a.accepted)) ? 'Address is already an owner of the Safe' : null;
        };
        if (a.kind === 'transfer') {
            e.asset = a.asset ? null : 'Asset is mandatory.';
            e.amount = a.asset ? amount('Amount', a.asset.decimals) : 'Amount is mandatory.';
            e.recipient = address('Recipient');
        } else if (a.kind === 'mint') {
            e.recipient = address('Address');
            e.amount = amount('Amount', 18);
        } else if (a.kind === 'metadata') {
            const label = a.target === 'dao' ? 'DAO name' : 'Process name';
            e.name = a.name.trim() === '' ? label + ' is mandatory.' : null;
            if (a.target === 'plugin') {
                e.processKey = a.processKey.trim() === '' ? 'Key is mandatory.' : /^[A-Z]{1,5}$/.test(a.processKey) ? null : 'Invalid Key format.';
            }
            a.resources.forEach((r, i) => {
                e['url' + i] = r.url.trim() === '' ? 'URL is mandatory.' : URL_RE.test(r.url.trim()) ? null : 'Invalid URL format.';
            });
        } else if (a.kind === 'settings') {
            e.duration = a.days * 24 + a.hours + a.minutes / 60 < 1 ? 'Duration must be at least 1 hour.' : null;
        } else if (a.kind === 'add-owner' || a.kind === 'swap-owner') {
            e.recipient = newOwner();
        } else if (a.kind === 'call' && a.raw) {
            e.call = /^0x([0-9a-fA-F]{2})+$/.test(callValues(a).data ?? a.data) ? null : 'data';
        } else if (a.kind === 'call' && a.params) {
            e.call = callParams(a).some((v, i) => (a.params[i].type === 'address' ? !isAddress(v) : !/^\d+$/.test(String(v ?? '')))) ? 'parameters' : null;
        }
        if (a.kind === 'add-owner' || a.kind === 'remove-owner') {
            // A threshold the user set is kept when the owners before the action change: the field's rule on the total reports it.
            const total = ownersAt(list, index).owners.length + (a.kind === 'add-owner' ? 1 : -1);
            e.threshold = a.thresholdSet && a.threshold > total ? 'Threshold must be ' + total + ' or less.' : null;
        }
        if (a.kind === 'remove-owner' || a.kind === 'swap-owner') {
            e.owner = a.owner ? null : (a.kind === 'swap-owner' ? 'Owner to replace' : 'Owner to remove') + ' is mandatory.';
        }
        return e;
    };
    // The kit's own fields show their errors when their form is asked to check them.
    const showCallErrors = () => {
        if (window.__actionsForm) {
            window.__actionsForm.trigger();
        }
    };
    const isValid = (list) => list.every((a, i) => Object.values(errorsOf(a, list, i)).every((m) => !m));

    // ---- calldata ----
    const word = (v) => (typeof v === 'string' && v.startsWith('0x') ? v.slice(2).toLowerCase() : BigInt(v).toString(16)).padStart(64, '0');
    const units = (amount, decimals) => {
        const [whole, part = ''] = String(amount || '0').split('.');
        return BigInt((whole || '0') + part.slice(0, decimals).padEnd(decimals, '0'));
    };
    const fromUnits = (value, decimals) => {
        const s = value.toString().padStart(decimals + 1, '0');
        return (s.slice(0, s.length - decimals) + '.' + s.slice(s.length - decimals)).replace(/\.?0+$/, '');
    };
    // { to, value, data, fn }: the call an action commits to.
    const encode = (a, list = [a], index = 0) => {
        const to = a.accepted || ZERO;
        const previous = (owner) => {
            const { owners } = ownersAt(list, index);
            const at = owners.findIndex((o) => same(o.address, owner));
            return at > 0 ? owners[at - 1].address : SENTINEL;
        };
        const owner = a.owner ? a.owner.address : ZERO;
        switch (a.kind) {
            case 'transfer': {
                if (!a.asset) {
                    return { to: ZERO, value: '', data: '0x' };
                }
                const value = units(a.amount, a.asset.decimals);
                return a.asset.symbol === 'ETH'
                    ? { to, value: value.toString(), data: '0x', fn: 'Transfer' }
                    : { to: a.asset.address, value: '0', data: '0xa9059cbb' + word(to) + word(value), fn: 'transfer' };
            }
            case 'mint':
                return { to: MRD, value: '0', data: '0x40c10f19' + word(to) + word(units(a.amount, 18)), fn: 'mint' };
            case 'metadata':
                return { to: a.target === 'dao' ? DAO : PLUGIN, value: '0', data: '0xee57e36f' + word(32) + word(4) + '697066730'.padEnd(64, '0'), fn: 'setMetadata' };
            case 'settings':
                return { to: PLUGIN, value: '0', fn: 'updateVotingSettings',
                    data: '0x0dfb278e' + [{ standard: 0, early: 1, change: 2 }[a.mode], a.support * 1e4, a.participation * 1e4, ((a.days * 24 + a.hours) * 60 + a.minutes) * 60, units(a.eligible === 'any' ? '0' : a.minPower, 18)].map(word).join('') };
            case 'add-owner':
                return { to: SAFE, value: '0', data: '0x0d582f13' + word(to) + word(a.threshold), fn: 'addOwnerWithThreshold' };
            case 'remove-owner':
                return { to: SAFE, value: '0', data: '0xf8dc5dd9' + word(previous(owner)) + word(owner) + word(a.threshold), fn: 'removeOwner' };
            case 'swap-owner':
                return { to: SAFE, value: '0', data: '0xe318b52b' + word(previous(owner)) + word(owner) + word(to), fn: 'swapOwner' };
            default: {
                const params = a.params ? '0x' + (a.selector || '0x').slice(2) + callParams(a).map((v) => { try { return word(v || 0); } catch { return word(0); } }).join('') : undefined;
                return { to: a.to, value: callValues(a).value || a.value, data: params ?? callValues(a).data ?? a.data, fn: a.fn };
            }
        }
    };

    // ---- the JSON file: [{ to, value, data }], and its messages (app.governance.createProposalForm.actionsImportExport) ----
    const parseFile = (text, account) => {
        let parsed;
        try {
            parsed = JSON.parse(text);
        } catch {
            return { error: 'Not a valid actions file.' };
        }
        const wrongFormat = 'The uploaded data is incorrectly formatted. e.g. [{"to":"","value": 0,"data": ""}]';
        if (!Array.isArray(parsed)) {
            return { error: wrongFormat };
        }
        for (const a of parsed) {
            if (a == null || typeof a !== 'object' || !('to' in a && 'value' in a && 'data' in a)) {
                return { error: wrongFormat };
            }
            if (!isAddress(a.to)) {
                return { error: 'Invalid address format in action "to" field.' };
            }
            if (!/^\d+$/.test(String(a.value))) {
                return { error: 'Invalid value in action "value" field. Must be a non-negative number.' };
            }
            if (!/^0x([0-9a-fA-F]{2})*$/.test(String(a.data))) {
                return { error: 'Invalid data format in action "data" field. Must be a hex string.' };
            }
        }
        return { actions: parsed.map((a) => decode(a, account)) };
    };
    const decode = ({ to, value, data }, account) => {
        const tokens = TOKENS[account];
        if (data === '0x' && String(value) !== '0') {
            const asset = tokens.find((t) => t.symbol === 'ETH');
            return { ...base('transfer'), asset, amount: fromUnits(BigInt(value), 18), ...recipientFields(to) };
        }
        const asset = tokens.find((t) => same(t.address, to));
        if (asset && data.startsWith('0xa9059cbb') && data.length === 138) {
            return { ...base('transfer'), asset, amount: fromUnits(BigInt('0x' + data.slice(74)), asset.decimals), ...recipientFields('0x' + data.slice(34, 74)) };
        }
        if (data.startsWith('0x095ea7b3') && data.length === 138) {
            return call({ to, contract: asset ? asset.name : undefined, data, params: [{ name: 'spender', type: 'address', value: window.GovUiKit.addressUtils.getChecksum('0x' + data.slice(34, 74)) }, { name: 'value', type: 'uint256', value: BigInt('0x' + data.slice(74)).toString() }] });
        }
        return call({ to, contract: undefined, fn: undefined, selector: undefined, value: String(value), data, params: null });
    };
    const download = (list) => {
        const json = JSON.stringify(list.map((a, i) => encode(a, list, i)).map(({ to, value, data }) => ({ to, value: value || '0', data })), null, 2);
        const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'actions.json';
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    };
    // What the sample dApp of the WalletConnect dialog sends: an approval of the token, then the deposit.
    const dappRequests = () => {
        const router = window.GovUiKit.addressUtils.getChecksum(HARBOR_ROUTER), amount = '25000000000';
        return [
            call({ data: '0x095ea7b3' + word(router) + word(amount), params: [{ name: 'spender', type: 'address', value: router }, { name: 'value', type: 'uint256', value: amount }] }),
            call({ to: router, contract: 'Harbor Router', fn: 'deposit', selector: '0x47e7ef24', data: '0x47e7ef24' + word(USDC.address) + word(amount), params: [{ name: 'asset', type: 'address', value: window.GovUiKit.addressUtils.getChecksum(USDC.address) }, { name: 'amount', type: 'uint256', value: amount }] }),
        ];
    };

    // ---- the state a wizard holds, and what it hands to the parts ----
    // What a wizard was opened with (its link): start 'actions' = the actions come first; actions 'transfer' = one Transfer is already
    // added; from=workspace with scope and page = where in the workspace to go back to.
    const start = () => {
        let q = new URLSearchParams();
        try {
            q = window.linkParams();
        } catch {}
        const scope = q.get('scope') || q.get('account');
        const known = q.get('from') === 'workspace' && ['all', 'meridian', 'atlas', 'northstar', 'safe'].includes(scope) && ['overview', 'proposals', 'transactions', 'assets'].includes(q.get('page'));
        return {
            actionsFirst: q.get('start') === 'actions',
            actions: q.get('actions') === 'transfer' ? [create('transfer', '', [])] : [],
            // The wallet is connected by then: the flow asks for it before it opens.
            workspaceHref: known ? 'Workspace.dc.html?account=' + scope + '&page=' + q.get('page') + '&wallet=connected' : null,
        };
    };
    const initialState = () => ({ actions: [], touched: {}, submitted: false, contract: false, contractQuery: '', openComposer: 0, dlg: null, actionId: null, assetSearch: '', simStatus: 'loading', simAt: null });
    const controller = (c, account) => {
        const key = (id, field) => 'action-' + id + '-' + field;
        const touch = (keys) => c.setState((s) => ({ touched: { ...s.touched, ...Object.fromEntries(keys.map((k) => [k, true])) } }));
        const patch = (id, value) => c.setState((s) => ({ actions: s.actions.map((a) => (a.id === id ? { ...a, ...(typeof value === 'function' ? value(a) : value) } : a)) }));
        const add = (actions) => c.setState((s) => ({ actions: [...s.actions, ...actions] }));
        // Runs `then` when every action is valid; else each field with an error shows it, and nothing runs. As in the app,
        // this is not a submit: the Next button does not turn critical.
        const ifValid = (then) => {
            const list = c.state.actions;
            if (isValid(list)) {
                then();
                return;
            }
            touch(list.flatMap((a, i) => Object.entries(errorsOf(a, list, i)).filter(([, m]) => m).map(([field]) => key(a.id, field))));
            showCallErrors();
            window.focusFirstError();
        };
        const closeDialog = () => {
            clearTimeout(c.simTimer);
            c.setState({ dlg: null });
        };
        // The kit's fields of a contract call hold their values themselves: the wizard renders again as they change.
        window.__actionsFormChanged = () => c.setState((s) => ({ formChange: (s.formChange || 0) + 1 }));
        const callbacks = {
            pick: (kind, query) => {
                if (kind === 'contract') {
                    c.setState({ dlg: 'contract', contractQuery: query });
                } else if (kind === 'connect') {
                    c.setState({ dlg: 'connect' });
                } else {
                    c.setState((s) => ({ actions: [...s.actions, create(kind, query, s.actions)] }));
                }
            },
            importActions: add,
            patch,
            touch: (id, field) => touch([key(id, field)]),
            openAsset: (id) => c.setState({ dlg: 'asset', actionId: id, assetSearch: '' }),
            openOwner: (id) => c.setState({ dlg: 'owner', actionId: id }),
            // The text counts at once; the kit's field confirms it with onAccept, and gives the ENS name of the address.
            recipient: (id, v) => patch(id, { recipient: v, accepted: addressIn(v), ens: undefined }),
            accept: (id, v) => patch(id, { accepted: v && v.address ? v.address : null, ens: v && v.address ? v.name : undefined }),
            remove: (id) => c.setState((s) => ({ actions: s.actions.filter((a) => a.id !== id) })),
            move: (id, by) => c.setState((s) => {
                const from = s.actions.findIndex((a) => a.id === id), to = from + by;
                if (to < 0 || to >= s.actions.length) {
                    return null;
                }
                const actions = s.actions.slice();
                [actions[from], actions[to]] = [actions[to], actions[from]];
                return { actions };
            }),
        };
        return {
            callbacks,
            closeDialog,
            download: () => ifValid(() => download(c.state.actions)),
            removeAll: () => c.setState({ actions: [], submitted: false }),
            // The simulation runs about 2 s (skeleton), then succeeds with sample data: a prototype has no backend.
            simulate: () => ifValid(() => {
                clearTimeout(c.simTimer);
                c.setState({ dlg: 'simulate', simStatus: 'loading' });
                c.simTimer = setTimeout(() => c.setState({ simStatus: 'success', simAt: Date.now() }), 2000);
            }),
            setAssetSearch: (v) => c.setState({ assetSearch: v }),
            selectAsset: (asset) => {
                patch(c.state.actionId, (a) => (a.asset && a.asset.address === asset.address ? {} : { asset, amount: '' }));
                closeDialog();
            },
            selectOwner: (owner) => {
                patch(c.state.actionId, { owner });
                closeDialog();
            },
            // The search opens again on the contract's functions, as in the app.
            addContract: () => c.setState((s) => ({ dlg: null, contract: true, openComposer: s.openComposer + 1 })),
            addFromDapp: (actions) => {
                add(actions);
                closeDialog();
            },
            // The actions as ActionsEditor draws them. An error shows once its field was left, or after a submit.
            view: () => {
                const s = c.state;
                return s.actions.map((a, i) => {
                    const errors = Object.fromEntries(Object.entries(errorsOf(a, s.actions, i)).map(([f, m]) => [f, s.submitted || f === 'threshold' || s.touched[key(a.id, f)] ? m : null]));
                    return { ...a, errors, safe: account === 'safe' ? ownersAt(s.actions, i) : undefined, encoded: encode(a, s.actions, i) };
                });
            },
            owners: () => {
                const s = c.state;
                return ownersAt(s.actions, s.actions.findIndex((a) => a.id === s.actionId)).owners;
            },
            ownerTitle: () => ((c.state.actions.find((a) => a.id === c.state.actionId) || {}).kind === 'swap-owner' ? 'Select owner to replace' : 'Select owner to remove'),
        };
    };

    return { DAO, SAFE, MRD, PLUGIN, NAMES, menuGroups, isAddress, isValid, showCallErrors, encode, parseFile, dappRequests, start, initialState, controller };
})();
