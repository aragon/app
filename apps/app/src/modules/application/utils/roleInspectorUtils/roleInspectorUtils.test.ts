import tokenVariables from '../../../../../node_modules/@aragon/gov-ui-kit/design-system/tokens/variables.json';
import { roleInspectorUtils, roleUtilityLabels } from './roleInspectorUtils';

describe('roleInspector utils', () => {
    it('reads the role of each kind of role class, and nothing from other classes', () => {
        const read = (className: string) => {
            const entry = roleInspectorUtils.parseClass(className);

            return entry == null
                ? undefined
                : `${entry.layer} ${entry.property}: ${roleInspectorUtils.formatEntry(entry)}`;
        };

        expect(
            [
                'bg-surface-secondary',
                'border-t-surface-default',
                'type-title-page',
                'type-strong',
                'type-body--unstepped',
                'px-inset-item',
                'p-inset-nav',
                'mt-section',
                'h-control-md',
                'gap-related--fixed-12',
                'hover:bg-surface-hover',
                '[&:hover]:gap-related!',
                'flex',
                'text-sm',
                'p-4',
                'bg-neutral-0',
                'type-unknown',
            ].map(read),
        ).toEqual([
            'colour background: bg-surface-secondary',
            'colour border top: border-surface-default',
            'text type: title-page',
            'text modifier: strong',
            'text type: body (exception: unstepped)',
            'spacing padding x: inset-item',
            'spacing padding: inset-nav',
            'spacing margin top: gap-section',
            'spacing height: control-md',
            'spacing gap: gap-related (exception: fixed-12)',
            'colour background: bg-surface-hover (on hover)',
            'spacing gap: gap-related (on [&:hover])',
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
        ]);
    });

    it('names what every functional role utility of the kit sets, and no other', () => {
        const { colorRoles, spacingRoles } = tokenVariables.$utilities;
        const prefixes = Object.keys({ ...colorRoles, ...spacingRoles }).map(
            (name) => name.replace(/-\*$/, ''),
        );

        expect(Object.keys(roleUtilityLabels).toSorted()).toEqual(
            prefixes.toSorted(),
        );
    });

    it('offers each colour role as its class, and the typography modifiers', () => {
        const { colour, text } = roleInspectorUtils.getIntendedRoleOptions();

        expect(colour).toEqual(
            expect.arrayContaining([
                'bg-surface-primary',
                'text-surface-primary',
                'border-surface-default',
            ]),
        );
        expect(text).toEqual(
            expect.arrayContaining(['body', 'strong', 'mono', 'numeric']),
        );
    });

    it('reads the typography role an element inherits from the nearest ancestor that sets one', () => {
        document.body.innerHTML =
            '<main class="type-body"><section class="type-supporting"><span id="target" class="type-strong">x</span></section></main>';
        const roles = roleInspectorUtils.getElementRoles(
            document.getElementById('target') as HTMLElement,
        );

        expect(roleInspectorUtils.formatLayer(roles, 'text')).toEqual([
            'type: supporting (inherited)',
            'modifier: strong',
        ]);
    });

    it('finds a flagged element again by its path, telling same-path elements apart by text', () => {
        // The four-step path of either paragraph is `div > section > div > p`.
        const block = (text: string) =>
            `<div><section><div><p>${text}</p></div></section></div>`;
        document.body.innerHTML = `<main>${block('First')}</main><footer>${block('Second')}</footer>`;
        const [, second] = document.body.getElementsByTagName('p');
        const flag = {
            cssPath: roleInspectorUtils.getCssPath(second),
            text: roleInspectorUtils.getTextSnippet(second),
        };

        expect(flag.cssPath).toBe('div > section > div > p');
        expect(roleInspectorUtils.findFlagElement(flag)).toBe(second);

        second.textContent = 'Changed';
        expect(roleInspectorUtils.findFlagElement(flag)).toBeUndefined();
    });

    it('names a spacing role by its step and adds its value when given them, other layers unchanged', () => {
        document.body.innerHTML =
            '<p id="target" class="type-body gap-group-stepped--16-24 px-inset-item">x</p>';
        const target = document.getElementById('target') as HTMLElement;
        const roles = roleInspectorUtils.getElementRoles(target);
        const stepOf = ({ role }: { role: string }) =>
            role === 'inset-item' ? 'inset-sm' : undefined;
        const pxOf = () => '16px';

        expect(
            roleInspectorUtils.formatLayer(roles, 'spacing', { stepOf, pxOf }),
        ).toEqual([
            'gap: gap-group-stepped (exception: 16-24) · 16px',
            'padding x: inset-sm · 16px',
        ]);
        expect(
            roleInspectorUtils.formatLayer(roles, 'text', { stepOf, pxOf }),
        ).toEqual(['type: body']);
    });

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
        expect(roleInspectorUtils.getSpacingPx(element, entry('gap'))).toEqual(
            '8px',
        );
        expect(
            roleInspectorUtils.getSpacingPx(
                element,
                entry('space between (y)'),
            ),
        ).toBeUndefined();
    });
});
