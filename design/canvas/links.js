// The details a link between two prototypes carries (X.dc.html?account=atlas). A design canvas follows such a link by
// frame name and drops what comes after the "?", and its frames have no address of their own to read it from. So a click
// keeps the details in the browser session, and the prototype that opens next reads them back.
//
//   window.linkParams() → URLSearchParams: from the page's address where it has one, else from the link just followed.
(() => {
    const KEY = 'aragon-prototype-link';
    const FRESH_MS = 20_000; // long enough for the next frame to load; a later visit to it starts from its defaults
    const fileOf = (address) =>
        address.split(/[?#]/)[0].split('/').pop() || '';
    let params;

    document.addEventListener(
        'click',
        (event) => {
            const href =
                event.target.closest?.('a[href]')?.getAttribute('href') ?? '';
            const file = fileOf(href);
            if (!file.endsWith('.dc.html')) {
                return;
            }
            const query = href.split('#')[0].split('?')[1] ?? '';
            try {
                const link = { file, query, at: Date.now() };
                window.sessionStorage.setItem(KEY, JSON.stringify(link));
            } catch {
                // No storage: the next prototype opens with its defaults.
            }
        },
        true,
    );

    const followed = () => {
        try {
            const link = JSON.parse(window.sessionStorage.getItem(KEY));
            const isThis = link?.file === fileOf(document.baseURI);
            return isThis && Date.now() - link.at < FRESH_MS ? link.query : '';
        } catch {
            return '';
        }
    };

    window.linkParams = () => {
        params ??= new URLSearchParams(window.location.search || followed());
        return params;
    };
})();
