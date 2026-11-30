import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { roleInspectorUtils } from '../../../utils/roleInspectorUtils';
import { RoleInspectorLabel } from './roleInspectorLabel';
import type { IRoleInspectorLabelProps } from './roleInspectorLabel.api';

describe('<RoleInspectorLabel /> component', () => {
    const createTestComponent = (props?: Partial<IRoleInspectorLabelProps>) => {
        const completeProps: IRoleInspectorLabelProps = {
            roles: roleInspectorUtils.parseClassList([]),
            targetRect: { top: 300, bottom: 340, left: 20 },
            onFlag: jest.fn(),
            ...props,
        };

        return <RoleInspectorLabel {...completeProps} />;
    };

    it('lists the roles of the element by layer, exceptions marked', () => {
        const roles = roleInspectorUtils.parseClassList([
            'bg-surface-secondary',
            'type-body--unstepped',
            'px-inset-item',
        ]);
        render(createTestComponent({ roles }));

        expect(screen.getByText('Colour')).toBeInTheDocument();
        expect(
            screen.getByText('background: bg-surface-secondary'),
        ).toBeInTheDocument();
        expect(
            screen.getByText('type: body (exception: unstepped)'),
        ).toBeInTheDocument();
        expect(screen.getByText('padding x: inset-item')).toBeInTheDocument();
    });

    it('shows the inherited typography role, and "no role" for an empty layer', () => {
        document.body.innerHTML =
            '<main class="type-supporting"><span id="target">x</span></main>';
        const target = document.getElementById('target') as HTMLElement;
        render(
            createTestComponent({
                roles: roleInspectorUtils.getElementRoles(target),
            }),
        );

        expect(
            screen.getByText('type: supporting (inherited)'),
        ).toBeInTheDocument();
        expect(screen.getAllByText('no role')).toHaveLength(2);
    });

    it('calls onFlag when the Flag button is clicked', async () => {
        const onFlag = jest.fn();
        render(createTestComponent({ onFlag }));

        await userEvent.click(screen.getByRole('button', { name: 'Flag' }));

        expect(onFlag).toHaveBeenCalled();
    });
});
