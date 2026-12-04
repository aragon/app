'use strict';
// Screenshots of the running app, to put next to `check-canvas.cjs --shots` of the same prototypes when an
// implementation is compared with its canvas by eye (RUNBOOK "Implement a design"). Start the app first
// (`pnpm dev` in apps/app); this script only opens pages.
//
// Nothing it does may leave the machine as a write. --base must be a localhost address, so a fake wallet never meets
// staging or production. The --wallet provider can connect and report its address and chain, and refuses every
// signing or sending method. Requests that write to an external service are aborted and printed: server actions (the
// IPFS pins), writes to the Safe transaction service, backend simulations and uploads, and raw transactions.
//
//   node design/publish/shoot-app.cjs --base <http://localhost:port> [--width 1440|390] [--flags a,b]
//                                     [--wallet <address>] [--eval <file.js>] <route> ...
//
// Routes are app paths (/workspace, /dao/ethereum-mainnet/0x…/dashboard). Without --width, each is shot at 1440 and
// at 390. --flags turns feature flags on through the app's own override cookie (aragon.featureFlags.overrides).
// --eval runs the async JS expression in the file in each page after it settles and before the screenshot (for
// click-throughs, which belong to a session and are not kept). Full-page screenshots go to design/.runtime/app-shots/.
// Exit code 1 if a route does not load, or throws a page error.
const fs = require('node:fs');
const path = require('node:path');
const { REPO, die } = require('./paths.cjs');

const OUT = path.join(REPO, 'design', '.runtime', 'app-shots');
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];
const COOKIE = 'aragon.featureFlags.overrides';

const args = process.argv.slice(2);
const option = (name) => {
    const i = args.indexOf(name);
    if (i < 0) {
        return undefined;
    }
    const [, value] = args.splice(i, 2);
    if (value === undefined || value.startsWith('--')) {
        die(`${name} needs a value`);
    }
    return value;
};
const base = option('--base');
const width = option('--width');
const flags = option('--flags');
const wallet = option('--wallet');
const evalFile = option('--eval');
const routes = args;
const widths = width ? [Number(width)] : [1440, 390];

let origin;
try {
    origin = new URL(base).origin;
} catch {
    die('--base is required: the local app, e.g. --base http://localhost:3000');
}
if (!LOCAL_HOSTS.includes(new URL(base).hostname)) {
    die(
        `--base ${base} is not a local address: this script only opens the app on this machine`,
    );
}
if (wallet && !/^0x[0-9a-fA-F]{40}$/.test(wallet)) {
    die(`--wallet ${wallet} is not an address`);
}
if (routes.length === 0 || routes.some((route) => !route.startsWith('/'))) {
    die('Give one or more routes, each starting with /');
}

// Playwright: the app's dependency, else one installed on the machine.
const playwright = (() => {
    for (const name of ['playwright', '@playwright/test']) {
        try {
            return require(
                require.resolve(name, {
                    paths: [path.join(REPO, 'apps', 'app'), REPO],
                }),
            );
        } catch {
            // try the next
        }
    }
    die(
        'Playwright not found: run pnpm install (it is a dependency of apps/app).',
    );
})();

// Runs in the page before the app: an EIP-1193 provider announced over EIP-6963, on Ethereum mainnet, that answers
// the few calls a connection needs and refuses anything that signs or sends.
const readOnlyWallet = (address) => {
    const refused =
        /^(eth_send|eth_sign|personal_sign|wallet_send|wallet_sign)/;
    const permissions = [{ parentCapability: 'eth_accounts' }];
    const answers = {
        eth_requestAccounts: [address],
        eth_accounts: [address],
        eth_chainId: '0x1',
        net_version: '1',
        wallet_getPermissions: permissions,
        wallet_requestPermissions: permissions,
    };
    const fail = (message, code) =>
        Promise.reject(
            Object.assign(new Error(`Read-only wallet: ${message}`), { code }),
        );
    const provider = {
        request: ({ method }) => {
            if (refused.test(method)) {
                console.warn(
                    `shoot-app: the read-only wallet refused ${method}`,
                );
                return fail(`${method} is refused`, 4001);
            }
            return Object.hasOwn(answers, method)
                ? Promise.resolve(answers[method])
                : fail(`${method} is not supported`, 4200);
        },
        on: () => undefined,
        removeListener: () => undefined,
    };
    const info = {
        uuid: '5c4b2a9e-0000-4000-8000-000000000001',
        name: 'Read-only test wallet',
        icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="%23888"/></svg>',
        rdns: 'org.aragon.shoot-app',
    };
    const announce = () =>
        window.dispatchEvent(
            new CustomEvent('eip6963:announceProvider', {
                detail: Object.freeze({ info, provider }),
            }),
        );
    window.addEventListener('eip6963:requestProvider', announce);
    announce();
};

// A write to an external service, or undefined. Reads (GET, the workspace queries, decoding) pass.
const writeOf = (request) => {
    const url = new URL(request.url());
    const method = request.method();
    if (request.headers()['next-action']) {
        return 'a server action (IPFS pin)';
    }
    if (
        method !== 'GET' &&
        method !== 'HEAD' &&
        url.pathname.startsWith('/api/safe/')
    ) {
        return 'a Safe transaction service write';
    }
    if (
        method === 'POST' &&
        /^\/api\/backend\/.*(\/simulations\/|\/campaign\/upload)/.test(
            url.pathname,
        )
    ) {
        return 'a backend simulation or upload';
    }
    if (
        method === 'POST' &&
        /eth_sendRawTransaction|eth_sendTransaction/.test(
            request.postData() ?? '',
        )
    ) {
        return 'a transaction sent to an RPC';
    }
    return undefined;
};

const shoot = async (browser, route, viewportWidth) => {
    const context = await browser.newContext({
        viewport: {
            width: viewportWidth,
            height: viewportWidth < 768 ? 844 : 900,
        },
        deviceScaleFactor: 1,
        locale: 'en-US',
        timezoneId: 'UTC',
    });
    if (flags) {
        const value = Object.fromEntries(
            flags.split(',').map((flag) => [flag.trim(), true]),
        );
        await context.addCookies([
            {
                name: COOKIE,
                value: encodeURIComponent(JSON.stringify(value)),
                url: origin,
            },
        ]);
    }
    if (wallet) {
        await context.addInitScript(readOnlyWallet, wallet);
    }
    const page = await context.newPage();
    const problems = [];
    const notes = [];
    let lastRequest = Date.now();
    page.on('pageerror', (error) =>
        problems.push(`page error: ${String(error).slice(0, 400)}`),
    );
    page.on(
        'console',
        (message) =>
            message.text().startsWith('shoot-app:') &&
            notes.push(message.text()),
    );
    // On the context, not the page: a tab a click-through opens goes through the same guard.
    await context.route('**/*', (routed) => {
        lastRequest = Date.now();
        const write = writeOf(routed.request());
        if (write) {
            notes.push(
                `shoot-app: aborted ${write}: ${routed.request().method()} ${routed.request().url()}`,
            );
            return routed.abort();
        }
        return routed.continue();
    });
    try {
        const response = await page.goto(`${origin}${route}`, {
            waitUntil: 'load',
            timeout: 180_000,
        });
        if (response && response.status() >= 400) {
            problems.push(`did not load: HTTP ${response.status()}`);
        }
    } catch (error) {
        problems.push(`did not load: ${String(error).slice(0, 300)}`);
    }
    // Wait for 2s without any request, at most 30s (a dev server compiles a route on its first visit).
    for (
        const start = Date.now();
        Date.now() - start < 30_000 && Date.now() - lastRequest < 2000;
    ) {
        await page.waitForTimeout(250);
    }
    let evalResult;
    if (evalFile && problems.length === 0) {
        evalResult = await page
            .evaluate(fs.readFileSync(evalFile, 'utf8'))
            .catch((error) => {
                problems.push(`--eval: ${String(error)}`);
            });
    }
    fs.mkdirSync(OUT, { recursive: true });
    const name = route.replace(/^\/+/, '').replace(/\W+/g, '_') || 'root';
    const file = path.join(
        OUT,
        `${name}${wallet ? '-wallet' : ''}-${viewportWidth}.png`,
    );
    await page.screenshot({ path: file, fullPage: true });
    await context.close();
    return { problems, notes, evalResult, file };
};

(async () => {
    const browser = await playwright.chromium.launch();
    let failed = false;
    // One at a time: a dev server compiles each route once, and parallel first visits only slow it down.
    for (const route of routes) {
        for (const viewportWidth of widths) {
            const { problems, notes, evalResult, file } = await shoot(
                browser,
                route,
                viewportWidth,
            );
            console.log(
                `${problems.length > 0 ? 'FAIL' : 'ok  '} ${route} @${viewportWidth}  ${path.relative(REPO, file)}`,
            );
            for (const line of [...new Set([...problems, ...notes])]) {
                console.log(`     ${line}`);
            }
            if (evalResult !== undefined) {
                console.log(
                    typeof evalResult === 'string'
                        ? evalResult
                        : JSON.stringify(evalResult, null, 1),
                );
            }
            failed ||= problems.length > 0;
        }
    }
    await browser.close();
    process.exit(failed ? 1 : 0);
})();
