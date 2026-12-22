/*
 * The address book of the prototypes (apps/app: modules/addressBook, workspaceAliasUtils, recentAddressesUtils).
 *
 * One sample book for every frame: the names of your workspaces, the DAO names the app has loaded, the ENS names of the
 * sample people and the recent addresses. `AddressBook.Provider` gives them to the kit, whose own widgets then name every
 * address (AddressOutput and its popover, the member and vote rows) and offer the names in every address field
 * (AddressInput). A prototype uses it as its outer element, in place of GovUiKit.GukModulesProvider, and mounts
 * WsAddressNameDialogs once: the pencil of a popover and "Add address" in a field open that dialog.
 *
 *   <x-import component-from-global-scope="AddressBook.Provider" workspace-id="meridian" chain-id="{{1}}">
 *
 * workspace-id: the workspace of the page; none on a DAO page, where the first workspace is the current one and the dialog
 * asks which workspace to save in. chain-id: the network of the page.
 *
 * Saved names and recent addresses are kept in sessionStorage: a name given in one frame shows in the others, and a new
 * tab starts from the samples again. No request is made: ENS is answered here (`ENS` below; any other name ending in
 * .eth gets an address made up from it, except names starting with "unknown", which have none).
 */
(() => {
    const KEY = 'aragon-prototype-address-book';
    const RECENTS_PER_NETWORK = 5;
    const ALL_NETWORKS = 0;
    const ZERO = '0x0000000000000000000000000000000000000000';
    const ANY_ADDRESS = '0xffffffffffffffffffffffffffffffffffffffff';
    const day = 86_400_000;

    // In the order of the app's network lists (networkDefinitions, `order`); fileId is the network in an exported file.
    const NETWORKS = [
        { chainId: 11155111, name: 'Ethereum Sepolia', logo: 'assets/networks/sepolia.svg', fileId: 'ethereum-sepolia', explorer: 'https://sepolia.etherscan.io', isTestnet: true },
        { chainId: 1, name: 'Ethereum', logo: 'assets/networks/ethereum.svg', fileId: 'ethereum-mainnet', explorer: 'https://etherscan.io' },
        { chainId: 8453, name: 'Base', logo: 'assets/networks/base.svg', fileId: 'base-mainnet', explorer: 'https://basescan.org' },
        { chainId: 56, name: 'BNB Smart Chain', logo: 'assets/networks/bnb.svg', fileId: 'bnb-mainnet', explorer: 'https://bscscan.com' },
        { chainId: 143, name: 'Monad', logo: 'assets/networks/monad.svg', fileId: 'monad-mainnet', explorer: 'https://monadscan.com' },
        { chainId: 4663, name: 'Robinhood Chain', logo: 'assets/networks/robinhood.svg', fileId: 'robinhood-mainnet', explorer: 'https://robinhoodchain.blockscout.com' },
        { chainId: 42161, name: 'Arbitrum', logo: 'assets/networks/arbitrum.svg', fileId: 'arbitrum-mainnet', explorer: 'https://arbiscan.io' },
        { chainId: 137, name: 'Polygon', logo: 'assets/networks/polygon.svg', fileId: 'polygon-mainnet', explorer: 'https://polygonscan.com' },
        { chainId: 43114, name: 'Avalanche', logo: 'assets/networks/avalanche.svg', fileId: 'avax-mainnet', explorer: 'https://snowtrace.io' },
        { chainId: 10, name: 'Optimism', logo: 'assets/networks/optimism.svg', fileId: 'optimism-mainnet', explorer: 'https://optimistic.etherscan.io' },
        { chainId: 747474, name: 'Katana', logo: 'assets/networks/katana.svg', fileId: 'katana-mainnet', explorer: 'https://katanascan.com' },
        { chainId: 324, name: 'zkSync', logo: 'assets/networks/zksync.svg', fileId: 'zksync-mainnet', explorer: 'https://explorer.zksync.io' },
        { chainId: 4114, name: 'Citrea', logo: 'assets/networks/citrea.svg', fileId: 'citrea-mainnet', explorer: 'https://explorer.mainnet.citrea.xyz' },
        { chainId: 88888, name: 'Chiliz', logo: 'assets/networks/chiliz.svg', fileId: 'chiliz-mainnet', explorer: 'https://scan.chiliz.com' },
        { chainId: 43111, name: 'Hemi', logo: 'assets/networks/hemi.svg', fileId: 'hemi-mainnet', explorer: 'https://explorer.hemi.xyz' },
        { chainId: 560048, name: 'Ethereum Hoodi', logo: 'assets/networks/hoodi.svg', fileId: 'ethereum-hoodi', explorer: 'https://hoodi.etherscan.io', isTestnet: true },
        { chainId: 84532, name: 'Base Sepolia', logo: 'assets/networks/base_sepolia.svg', fileId: 'base-sepolia', explorer: 'https://sepolia.basescan.org', isTestnet: true },
        { chainId: 97, name: 'BNB Smart Chain Testnet', logo: 'assets/networks/bnb_testnet.svg', fileId: 'bnb-testnet', explorer: 'https://testnet.bscscan.com', isTestnet: true },
        { chainId: 80002, name: 'Polygon Amoy', logo: 'assets/networks/polygon_amoy.svg', fileId: 'polygon-amoy', explorer: 'https://amoy.polygonscan.com', isTestnet: true },
    ];

    // The DAOs and processes the app has loaded: their names show without being saved.
    const DAO_NAMES = {
        '0xc8c322384903ee8f11f511b71d0504237886bcde': 'Meridian DAO',
        '0x31154ff59ea91264c4fd75aba7d8a2fc5a69d368': 'Atlas Grants Council',
        '0xa767846912853e30403f3efb946a5250e8e6a063': 'Northstar Protocol',
        '0xa147f2ed0bb4a9739ae43eaf09e5ce318c9c8fda': 'Meridian Token Voting',
        '0x2c50cdfaebb0d839f5efdfd5cb0addc1ab8ca5ae': 'Grants Council Multisig',
        '0xff1fb33fbd069eaa0077e9bd0af3fe00a54c6f09': 'Northstar Staged Governance',
        '0x566805a83e872e67a32d84596b81d16faa7ba6a2': 'Core Team',
    };
    // Names of verified contracts: only the start of a new name (useNameSuggestion), never shown for an address.
    const CONTRACT_NAMES = {
        '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48': 'FiatTokenProxy',
        '0x6b175474e89094c44da98b954eedeac495271d0f': 'Dai',
        '0x4b3f5d1a0c8e7d2b9a6f1e3c5d7b9a0c2e4f6a8b': 'HarborRouter',
    };
    const ENS = {
        'nadia.eth': '0x9cb2a4c4d6169507a60086dbdb9616ecff27d98a',
        'kofi-mensah.eth': '0xac6399087027f972e6d2ab830dc9b33cda035642',
        'lenaweber.eth': '0x826e7eb63d237333d9063dc74e7ce8e222b0fc05',
        'sofiaruiz.eth': '0xd7ae7a08d86bdd5c6d4d95961f6af3264351ae7a',
        'tomas.eth': '0xb8616ba616766bd8fbdc69ded1b02e41b482b98e',
        'marcusj.eth': '0x3696e5ef91009a09864eb6c1cdb58eb0091df5d8',
        'chenwei.eth': '0x8a25faabbd80f71248328cf3a5867d3168210a46',
        'jonas-b.eth': '0x6dd753d9ebc280a364354dbf6603d3f2a279a65c',
        'ines-alvarez.eth': '0xcdc7d3f9b0174765aaf7be715f9c357c663a1c81',
        'dmitri.eth': '0x7331c334835fd8c5d6a351f67a517e6b0f452f63',
        'oren.eth': '0xde0da1b2c117fda1a3e2dc30bc213d3b6baf40ec',
        'priya-n.eth': '0x78084649f806810005aca274afe28cd141a74124',
        // Reads like an address: the popover warns.
        '0x9cb2d98a.eth': '0x5e1f0b7c3a9d2e4f6b8c0d1a3e5f7b9c1d3e5f70',
    };
    // These names lead to an address, and the address does not name them back.
    const ENS_FORWARD_ONLY = {
        'meridian.dao.eth': '0xc8c322384903ee8f11f511b71d0504237886bcde',
        'atlas-grants.dao.eth': '0x31154ff59ea91264c4fd75aba7d8a2fc5a69d368',
        'northstar.dao.eth': '0xa767846912853e30403f3efb946a5250e8e6a063',
    };
    // Its ENS name never comes back: the loading state (AddressStates).
    const NEVER_ANSWERS = '0x7d1a9e3c5b0f2a4c6e8d0b1f3a5c7e9d2b4f6a81';

    const SAFE_LOGO = 'assets/safeWallet.png';
    const account = (address, name, type, avatar) => ({ address, name, type, avatar, chainId: 1 });
    const alias = (address, name, chainId, days) => ({ address, name, chainId, updatedAt: Date.now() - days * day });
    const COUNCIL_SAFE = '0x515feC2E8F6553948b1D57C14c1243a1405C02e2';
    const NORTHSTAR = account('0xa767846912853e30403f3efb946a5250e8e6a063', 'Northstar Protocol', 'dao', 'assets/mock/avatar/northstar.svg');
    const samples = () => [
        {
            id: 'meridian',
            name: 'Meridian Ecosystem',
            accounts: [
                account('0xc8c322384903ee8f11f511b71d0504237886bcde', 'Meridian DAO', 'dao', 'assets/mock/avatar/meridian.svg'),
                account('0x31154ff59ea91264c4fd75aba7d8a2fc5a69d368', 'Atlas Grants Council', 'dao', 'assets/mock/avatar/atlas.svg'),
                NORTHSTAR,
                account(COUNCIL_SAFE, 'Northstar Council Safe', 'safe', SAFE_LOGO),
            ],
            aliases: [
                alias(COUNCIL_SAFE, 'Northstar Council Safe', 1, 40),
                alias('0x826e7eb63d237333d9063dc74e7ce8e222b0fc05', 'Lena Weber', null, 21),
                alias('0xdce3a01d0357efb601efac0fdd836d2e1b3bc242', 'Payroll Safe', 1, 18),
                alias('0x981fd5d26674aecdb6d65d1038cc3921eeb4619a', 'Coinbase deposit', null, 12),
                alias('0xcb4003064c1bf62be86062f29f4efc2196d328c3', 'Audit escrow', 8453, 9),
                // Breaks today's rules (saved before them, or read from a file): it stays in the list with the reason and names nothing.
                alias('0x2a7c5259125b1491dc318d1142e9529357dcaaa0', 'Verified Treasury', 1, 60),
            ],
        },
        {
            id: 'contributors',
            name: 'Northstar Contributors',
            accounts: [NORTHSTAR],
            aliases: [
                alias('0x865f1f2c83b0ee4a9116da01bcc1e2661086e089', 'Ravi (treasury)', 1, 6),
                alias('0x826e7eb63d237333d9063dc74e7ce8e222b0fc05', 'Lena, council lead', null, 5),
                alias('0x697d04244eda05202c0c06aea0bfeced540eb42d', 'Payroll Safe', 1, 3),
            ],
        },
    ];
    // Shown by the states frame only: names that the app warns about.
    const warningSamples = () => [
        alias('0x3f5c8a1e7b2d4096c8e1a3b5d7f90214c6e8a0b2', '0xHarbor Labs', null, 2),
    ];
    const RECENTS = [
        { address: '0xac6399087027f972e6d2ab830dc9b33cda035642', chainId: 1 },
        { address: '0x981fd5d26674aecdb6d65d1038cc3921eeb4619a', chainId: 1 },
    ];

    const lower = (address) => String(address || '').toLowerCase();
    const same = (a, b) => lower(a) === lower(b);
    const kit = () => window.GovUiKit;
    const fresh = () => ({ workspaces: samples(), recents: RECENTS });
    const read = () => {
        try {
            const stored = JSON.parse(window.sessionStorage.getItem(KEY));
            return Array.isArray(stored?.workspaces) && Array.isArray(stored?.recents) ? stored : null;
        } catch {
            return null;
        }
    };

    let data = read() ?? fresh();
    // The open dialog: { kind: 'name' | 'remove', key, workspaceId, address, name, chainId, alias, onDone }.
    let dialog = null;
    let dialogKey = 0;
    let version = 0;
    const listeners = new Set();
    const changed = () => {
        version += 1;
        for (const listener of [...listeners]) {
            listener();
        }
    };
    const save = (next) => {
        data = { ...data, ...next };
        try {
            window.sessionStorage.setItem(KEY, JSON.stringify(data));
        } catch {
            // No storage: the names last as long as the frame.
        }
        changed();
    };
    // Another frame of the canvas changed the book.
    window.addEventListener('storage', (event) => {
        if (event.key === KEY || event.key === null) {
            data = read() ?? fresh();
            changed();
        }
    });
    const subscribe = (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
    };

    const network = (chainId) => NETWORKS.find((n) => n.chainId === chainId);
    const networkName = (chainId) => (chainId == null || chainId === ALL_NETWORKS ? 'All networks' : (network(chainId)?.name ?? 'Unknown network'));
    const explorerUrl = (address, chainId) => {
        const base = network(chainId)?.explorer;
        return base ? `${base}/address/${address}` : undefined;
    };
    const workspace = (id) => data.workspaces.find((w) => w.id === id) ?? (id ? undefined : data.workspaces[0]);
    const canEdit = (address) => ![ZERO, ANY_ADDRESS, '0x0000000000000000000000000000000000000001', '0x0000000000000000000000000000000000000002'].includes(lower(address));
    const isListed = (item) => canEdit(item.address) && kit().validateName(item.name).ok;
    // The name saved for the network, else the one for all networks; with exact, only the first.
    const find = (aliases, address, chainId, exact) => {
        const named = (aliases ?? []).filter((item) => same(item.address, address));
        return named.find((item) => item.chainId === (chainId ?? null)) ?? (exact ? undefined : named.find((item) => item.chainId == null));
    };
    const accountName = (address, chainId, fallback, workspaceId) => {
        const saved = find(workspace(workspaceId)?.aliases, address, chainId ?? 1);
        return saved && isListed(saved) ? saved.name : fallback;
    };

    // Names of a saved address first, then other workspaces newest first, then the loaded DAOs (useAddressBookEntries).
    const buildEntries = (current) => {
        const entries = new Map();
        const add = (address, chainId, entry) => {
            const key = kit().addressEntryKey(address, chainId ?? ALL_NETWORKS);
            entries.set(key, [...(entries.get(key) ?? []), entry]);
        };
        for (const item of (current?.aliases ?? []).filter(isListed)) {
            add(item.address, item.chainId, { label: item.name, source: 'workspace', sourceLabel: current.name });
        }
        data.workspaces
            .filter((w) => w !== current)
            .flatMap((w) => w.aliases.filter(isListed).map((item) => ({ ...item, workspace: w.name })))
            .sort((a, b) => b.updatedAt - a.updatedAt)
            .forEach((item) => {
                add(item.address, item.chainId, { label: item.name, source: 'other-workspace', sourceLabel: item.workspace });
            });
        for (const [address, label] of Object.entries(DAO_NAMES)) {
            add(address, 1, { label, source: 'dao' });
        }
        return entries;
    };
    const buildGroups = (current) =>
        [current, ...data.workspaces.filter((w) => w !== current)]
            .filter(Boolean)
            .map((w) => ({
                id: w.id,
                label: w.name,
                isCurrent: w === current,
                info: w === current ? 'Current workspace' : undefined,
                rows: w.aliases
                    .filter(isListed)
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((item) => ({ address: item.address, chainId: item.chainId ?? ALL_NETWORKS })),
            }))
            .filter((group) => group.rows.length > 0);

    // ---- ENS, answered here ----
    const madeUp = new Map();
    const addressOf = (text) => {
        const name = lower(text);
        const known = ENS[name] ?? ENS_FORWARD_ONLY[name];
        if (known || !/^[^\s.]+(\.[^\s.]+)*\.eth$/.test(name) || name.startsWith('unknown')) {
            return known ?? null;
        }
        let seed = 0x811c9dc5;
        let hex = '';
        for (let i = 0; hex.length < 40; i += 1) {
            seed = Math.imul(seed ^ name.charCodeAt(i % name.length) ^ i, 0x01000193) >>> 0;
            hex += seed.toString(16).padStart(8, '0');
        }
        const address = `0x${hex.slice(0, 40)}`;
        madeUp.set(address, name);
        return address;
    };
    const ensNameOf = (address) => Object.keys(ENS).find((name) => same(ENS[name], address)) ?? madeUp.get(lower(address)) ?? null;
    const resolve = (address) => {
        if (same(address, NEVER_ANSWERS)) {
            return new Promise(() => undefined);
        }
        const label = ensNameOf(address);
        return Promise.resolve(label ? [{ label, source: 'ens' }] : []);
    };
    const answers = {
        getEnsName: ({ address }) => Promise.resolve(ensNameOf(address)),
        getEnsAddress: ({ name }) => Promise.resolve(addressOf(name) && kit().addressUtils.getChecksum(addressOf(name))),
        getEnsAvatar: () => Promise.resolve(null),
    };
    // The kit's hooks (AddressInput, MemberAvatar) ask ENS through the wagmi config of GukModulesProvider: the one it
    // falls back to is read from what it renders, and its client answers from the samples.
    const EnsAnswers = () => {
        const visit = (element, depth) => {
            const config = element?.props?.config;
            if (config?.getClient && !config.answersEns) {
                const { getClient } = config;
                const clients = new Map();
                config.answersEns = true;
                config.getClient = (parameters) => {
                    const client = getClient(parameters);
                    if (!clients.has(client)) {
                        clients.set(client, Object.assign(Object.create(client), answers));
                    }
                    return clients.get(client);
                };
            } else if (element?.props?.children && depth < 6) {
                visit(element.props.children, depth + 1);
            }
        };
        visit(kit().GukModulesProvider({ children: null }), 0);
        return null;
    };

    // ---- what the kit is given ----
    const renderAvatar = (workspaceId) => (address, chainId) => {
        const h = window.React.createElement, K = kit();
        const item = workspace(workspaceId)?.accounts.find((a) => same(a.address, address) && (chainId == null || a.chainId === chainId));
        if (!item) {
            return h(K.MemberAvatar, { address, size: 'md', className: 'shrink-0' });
        }
        return item.type === 'safe'
            ? h(K.Avatar, { src: item.avatar || SAFE_LOGO, size: 'md', className: 'shrink-0' })
            : h(K.DaoAvatar, { name: accountName(address, item.chainId, item.name, workspaceId), src: item.avatar, size: 'md', className: 'shrink-0' });
    };
    const open = (next) => {
        dialogKey += 1;
        dialog = { ...next, key: dialogKey };
        changed();
    };
    const close = (saved) => {
        const done = dialog?.onDone;
        dialog = null;
        changed();
        done?.(saved);
    };
    const sameRow = (a, b) => same(a.address, b.address) && a.chainId === b.chainId;
    const recent = {
        onRecord: (row) => {
            if (!canEdit(row.address) || !row.chainId) {
                return;
            }
            const others = data.recents.filter((r) => !sameRow(r, row));
            const kept = others.filter((r) => r.chainId === row.chainId).slice(0, RECENTS_PER_NETWORK - 1);
            save({ recents: [{ address: row.address, chainId: row.chainId }, ...others.filter((r) => r.chainId !== row.chainId || kept.includes(r))] });
        },
        onRemove: (row) => save({ recents: data.recents.filter((r) => !sameRow(r, row)) }),
    };

    const Provider = ({ workspaceId, chainId, children }) => {
        const React = window.React, h = React.createElement, K = kit();
        const at = React.useSyncExternalStore(subscribe, () => version);
        const page = workspaceId || undefined;
        const value = React.useMemo(() => {
            const current = workspace(page) ?? workspace();
            return {
                entries: buildEntries(current),
                picker: {
                    groups: buildGroups(current),
                    recent: { ...recent, rows: data.recents },
                    onAdd: current && ((typed) => new Promise((onDone) => open({ kind: 'name', workspaceId: page, ...typed, onDone }))),
                },
                hasWorkspace: Boolean(current),
            };
        }, [at, page]);
        const onEdit = React.useCallback((address, editChainId) => open({ kind: 'name', workspaceId: page, address, chainId: editChainId }), [page]);
        const avatar = React.useMemo(() => renderAvatar(page), [page, at]);
        const network = chainId ? Number(chainId) : undefined;
        return h(
            React.Fragment,
            null,
            h(EnsAnswers),
            h(
                K.GukModulesProvider,
                null,
                h(
                    K.AddressResolutionProvider,
                    { entries: value.entries, resolve, canEdit, onEdit: value.hasWorkspace ? onEdit : undefined, renderAvatar: avatar, buildExplorerUrl: explorerUrl },
                    h(K.AddressNetworkProvider, { chainId: network }, h(K.AddressPickerProvider, { value: value.picker }, children)),
                ),
            ),
        );
    };

    // ---- names, as workspaceAliasUtils saves and compares them ----
    const tidyName = (name) => String(name || '').trim().replace(/ {2,}/g, ' ');
    const shape = (address) => lower(address).slice(2, 6) + lower(address).slice(-4);
    const editWorkspace = (id, change) => save({ workspaces: data.workspaces.map((w) => (w.id === id ? { ...w, ...change(w) } : w)) });

    window.AddressBook = {
        ANY_ADDRESS,
        NETWORKS,
        NEVER_ANSWERS,
        Provider,
        subscribe,
        workspace,
        network,
        networkName,
        explorerUrl,
        accountName,
        addressOf,
        ensNameOf,
        find,
        // The value of an address row in a list of details (a DefinitionList `definition`): the address itself, linked to the explorer.
        definition: (address, chainId = 1) =>
            window.React.createElement(window.GovUiKit.AddressOutput, { address, chainId, href: window.AddressBook.explorerUrl(address, chainId), mode: 'address' }),
        chainIdOf: (name) => NETWORKS.find((n) => n.name === name)?.chainId ?? 1,
        // A sample account that has only a short address gets a full one that starts and ends like it.
        fullAddress: (short) => {
            const [start, end] = String(short).replace(/^0x/i, '').split('…');
            return end === undefined ? short : `0x${start}${'c4d81fa6'.repeat(5).slice(0, 40 - start.length - end.length)}${end}`;
        },
        tidyName,
        canEdit,
        workspaces: () => data.workspaces,
        dialog: () => dialog,
        open,
        close,
        // The first name of the address that is not yours and passes the rules, else its contract name (useNameSuggestion).
        suggestName: (address, chainId) =>
            [chainId == null || chainId === 1 ? DAO_NAMES[lower(address)] : undefined, ensNameOf(address), CONTRACT_NAMES[lower(address)]].find((name) => name && kit().validateName(name).ok) ?? '',
        findSameName: (named, address, name) => named.find((item) => !same(item.address, address) && kit().normalizeName(item.name) === kit().normalizeName(name)),
        findLookAlike: (named, address) => named.find((item) => !same(item.address, address) && shape(item.address) === shape(address)),
        // One name per address and network: it replaces the one saved for them. An edited name moves from previousChainId.
        upsert: (id, { address, name, chainId, previousChainId }) =>
            editWorkspace(id, (w) => ({
                aliases: w.aliases
                    .filter((item) => !(same(item.address, address) && (item.chainId === chainId || (previousChainId !== undefined && item.chainId === previousChainId))))
                    .concat([{ address, name: tidyName(name), chainId, updatedAt: Date.now() }]),
            })),
        remove: (id, target) => editWorkspace(id, (w) => ({ aliases: w.aliases.filter((item) => !(same(item.address, target.address) && item.chainId === target.chainId)) })),
        // The Workspace prototype says which workspaces there are; their saved names stay, a new one brings its own (an import).
        sync: (list) => {
            const next = list.map((w) => {
                const known = data.workspaces.find((k) => k.id === w.id);
                const sample = w.isSample ? samples().find((k) => k.id === w.id) : undefined;
                return { id: w.id, name: w.name, accounts: w.accounts, aliases: (w.isNew ? undefined : known?.aliases) ?? w.aliases ?? sample?.aliases ?? [] };
            });
            if (JSON.stringify(next) !== JSON.stringify(data.workspaces)) {
                save({ workspaces: next });
            }
        },
        // Back to the samples; the states frame adds the names it needs to show the warnings.
        reset: () => save(fresh()),
        addWarningSamples: () => {
            const [first] = data.workspaces;
            const missing = warningSamples().filter((item) => first && !find(first.aliases, item.address, item.chainId, true));
            if (missing.length > 0) {
                editWorkspace(first.id, (w) => ({ aliases: w.aliases.concat(missing) }));
            }
        },
    };
})();
