import { roleInspectorUtils } from './roleInspectorUtils';

describe('roleInspector utils', () => {
    const rolesOf = (className: string) =>
        roleInspectorUtils.parseClassList(className.split(' '));

    describe('parseClass', () => {
        it('reads colour roles of every colour utility, a border side included', () => {
            expect(
                rolesOf(
                    'bg-surface-secondary text-surface-primary border-t-surface-default icon-accent-primary ring-accent-focus',
                ).colour.map(({ property, role }) => [property, role]),
            ).toEqual([
                ['background', 'bg-surface-secondary'],
                ['text colour', 'text-surface-primary'],
                ['border top', 'border-surface-default'],
                ['icon colour', 'icon-accent-primary'],
                ['focus ring', 'ring-accent-focus'],
            ]);
        });

        it('reads typography roles and modifiers', () => {
            expect(
                rolesOf(
                    'type-title-page type-strong type-mono type-numeric',
                ).text.map(({ property, role }) => [property, role]),
            ).toEqual([
                ['type', 'title-page'],
                ['modifier', 'strong'],
                ['modifier', 'mono'],
                ['modifier', 'numeric'],
            ]);
        });

        it('reads spacing roles by the token each utility reads', () => {
            expect(
                rolesOf(
                    'px-inset-item py-inset-surface gap-related gap-group mt-section h-control-md px-control-lg min-h-row',
                ).spacing.map(({ property, role }) => [property, role]),
            ).toEqual([
                ['padding x', 'inset-item'],
                ['padding y', 'inset-surface'],
                ['gap', 'gap-related'],
                ['gap', 'gap-group'],
                ['margin top', 'gap-section'],
                ['height', 'control-md'],
                ['padding x', 'control-lg'],
                ['min height', 'row'],
            ]);
        });

        it('reads the navigation spacing roles', () => {
            expect(
                rolesOf('p-inset-nav gap-nav-related').spacing.map(
                    ({ role }) => role,
                ),
            ).toEqual(['inset-nav', 'gap-nav-related']);
        });

        it('marks an exception with its pattern', () => {
            const [type] = rolesOf('type-body--unstepped').text;
            const [gap, inset] = rolesOf(
                'gap-related--fixed-12 py-inset-flush--0-24',
            ).spacing;

            expect(type).toEqual(
                expect.objectContaining({
                    role: 'body--unstepped',
                    baseRole: 'body',
                    exception: 'unstepped',
                }),
            );
            expect(gap).toEqual(
                expect.objectContaining({
                    baseRole: 'gap-related',
                    exception: 'fixed-12',
                }),
            );
            expect(inset).toEqual(
                expect.objectContaining({
                    baseRole: 'inset-flush',
                    exception: '0-24',
                }),
            );
            expect(roleInspectorUtils.formatEntry(type)).toEqual(
                'body (exception: unstepped)',
            );
        });

        it('keeps the variant and the important modifier of a class', () => {
            const [hover] = rolesOf('hover:bg-surface-hover').colour;
            const [important] = rolesOf('gap-related!').spacing;

            expect(hover).toEqual(
                expect.objectContaining({
                    role: 'bg-surface-hover',
                    variant: 'hover',
                }),
            );
            expect(roleInspectorUtils.formatEntry(hover)).toEqual(
                'bg-surface-hover (on hover)',
            );
            expect(important.role).toEqual('gap-related');
            expect(
                roleInspectorUtils.parseClass('[&:hover]:bg-surface-hover')
                    ?.variant,
            ).toEqual('[&:hover]');
        });

        it('ignores classes that are not roles', () => {
            expect(
                rolesOf(
                    'flex text-sm p-4 gap-0 bg-neutral-0 h-full border-2 type-unknown text-center',
                ),
            ).toEqual({ colour: [], text: [], spacing: [] });
        });
    });

    describe('getElementRoles', () => {
        const render = (html: string) => {
            document.body.innerHTML = html;
            return document.getElementById('target') as HTMLElement;
        };

        it('reads the typography role inherited from the nearest ancestor that sets one', () => {
            const target = render(
                '<main class="type-body"><section class="type-supporting"><span id="target" class="type-strong">x</span></section></main>',
            );
            const roles = roleInspectorUtils.getElementRoles(target);

            expect(roles.inheritedText?.entry.role).toEqual('supporting');
            expect(roleInspectorUtils.formatLayer(roles, 'text')).toEqual([
                'type: supporting (inherited)',
                'modifier: strong',
            ]);
        });

        it('does not look up when the element sets a typography role', () => {
            const target = render(
                '<div class="type-body"><p id="target" class="type-caption">x</p></div>',
            );

            expect(
                roleInspectorUtils.getElementRoles(target).inheritedText,
            ).toBeUndefined();
        });

        it('reports no role when nothing sets a typography role', () => {
            const target = render('<p id="target" class="px-inset-item">x</p>');
            const roles = roleInspectorUtils.getElementRoles(target);

            expect(roleInspectorUtils.formatLayer(roles, 'text')).toEqual([
                'type: no role',
            ]);
            expect(roleInspectorUtils.formatLayer(roles, 'spacing')).toEqual([
                'padding x: inset-item',
            ]);
        });

        it('names a spacing role by its step and adds its value when given them, other layers unchanged', () => {
            const target = render(
                '<p id="target" class="type-body gap-group-stepped--16-24 px-inset-item">x</p>',
            );
            const roles = roleInspectorUtils.getElementRoles(target);
            const stepOf = ({ role }: { role: string }) =>
                role === 'inset-item' ? 'inset-sm' : undefined;

            const pxOf = () => '16px';

            expect(
                roleInspectorUtils.formatLayer(roles, 'spacing', {
                    stepOf,
                    pxOf,
                }),
            ).toEqual([
                'gap: gap-group-stepped (exception: 16-24) · 16px',
                'padding x: inset-sm · 16px',
            ]);
            expect(
                roleInspectorUtils.formatLayer(roles, 'text', { stepOf, pxOf }),
            ).toEqual(['type: body']);
        });
    });

    describe('getSpacingPx', () => {
        it('reads the rendered value of a spacing entry, both axes when they differ', () => {
            const element = document.createElement('div');
            element.style.padding = '12px 16px';
            element.style.rowGap = '8px';
            element.style.columnGap = '8px';
            const entry = (property: string) =>
                ({ property }) as Parameters<
                    typeof roleInspectorUtils.getSpacingPx
                >[1];

            expect(
                roleInspectorUtils.getSpacingPx(element, entry('padding x')),
            ).toEqual('16px');
            expect(
                roleInspectorUtils.getSpacingPx(element, entry('padding')),
            ).toEqual('12px / 16px');
            expect(
                roleInspectorUtils.getSpacingPx(element, entry('gap')),
            ).toEqual('8px');
            expect(
                roleInspectorUtils.getSpacingPx(
                    element,
                    entry('space between (y)'),
                ),
            ).toBeUndefined();
        });
    });

    describe('createFlag', () => {
        afterEach(() => {
            delete document.documentElement.dataset.typography;
        });

        it('records the element, the page, the viewport, the preview modes and the roles', () => {
            document.documentElement.dataset.typography = 'next-v3-sio';
            document.body.innerHTML =
                '<div class="type-body"><p id="target" class="bg-surface-primary px-inset-item">  Some   text </p></div>';
            const element = document.getElementById('target') as HTMLElement;

            const flag = roleInspectorUtils.createFlag({
                element,
                roles: roleInspectorUtils.getElementRoles(element),
                intendedRoles: { text: 'supporting' },
                note: ' Too big ',
            });

            expect(flag).toEqual(
                expect.objectContaining({
                    url: window.location.href,
                    pathname: window.location.pathname,
                    cssPath: 'p#target',
                    text: 'Some text',
                    classList: ['bg-surface-primary', 'px-inset-item'],
                    viewportWidth: window.innerWidth,
                    previewModes: {
                        theme: 'today',
                        typography: 'next-v3-sio',
                        spacing: 'today',
                    },
                    currentRoles: {
                        colour: ['background: bg-surface-primary'],
                        text: ['type: body (inherited)'],
                        spacing: ['padding x: inset-item'],
                    },
                    intendedRoles: { text: 'supporting' },
                    note: 'Too big',
                }),
            );
            expect(flag.id).not.toEqual('');
            expect(Number.isNaN(Date.parse(flag.createdAt))).toBe(false);
        });
    });

    describe('getCssPath and getTextSnippet', () => {
        it('builds a short path with positions among siblings, stopping at an id', () => {
            document.body.innerHTML =
                '<div id="root"><ul><li>a</li><li><span>b</span></li></ul></div>';
            const span = document.querySelector('span') as HTMLElement;

            expect(roleInspectorUtils.getCssPath(span)).toEqual(
                'div#root > ul > li:nth-of-type(2) > span',
            );
            expect(roleInspectorUtils.getCssPath(span, 2)).toEqual(
                'li:nth-of-type(2) > span',
            );
        });

        it('finds the element of a flag by its path, telling same-path elements apart by text', () => {
            document.body.innerHTML =
                '<main><p>First</p></main><section><div><p>Second</p></div><div><p>Third</p></div></section>';

            expect(
                roleInspectorUtils.findFlagElement({
                    cssPath: 'main > p',
                    text: 'Changed',
                })?.textContent,
            ).toEqual('First');
            expect(
                roleInspectorUtils.findFlagElement({
                    cssPath: 'div > p',
                    text: 'Third',
                })?.textContent,
            ).toEqual('Third');
            expect(
                roleInspectorUtils.findFlagElement({
                    cssPath: 'div > p',
                    text: 'Gone',
                }),
            ).toBeUndefined();
            expect(
                roleInspectorUtils.findFlagElement({
                    cssPath: 'aside > p',
                    text: 'First',
                }),
            ).toBeUndefined();
            expect(
                roleInspectorUtils.findFlagElement({
                    cssPath: 'p:nth-of-type(',
                    text: 'First',
                }),
            ).toBeUndefined();
        });

        it('collapses whitespace and cuts the text', () => {
            document.body.innerHTML = `<p>  Hello \n   world ${'x'.repeat(100)}</p>`;
            const snippet = roleInspectorUtils.getTextSnippet(
                document.querySelector('p') as HTMLElement,
            );

            expect(snippet.startsWith('Hello world x')).toBe(true);
            expect(snippet).toHaveLength(80);
        });
    });
});
