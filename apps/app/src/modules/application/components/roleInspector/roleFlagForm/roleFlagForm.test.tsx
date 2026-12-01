import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { roleInspectorUtils } from '../../../utils/roleInspectorUtils';
import { RoleFlagForm } from './roleFlagForm';
import type { IRoleFlagFormProps } from './roleFlagForm.api';

describe('<RoleFlagForm /> component', () => {
    const createTestComponent = (props?: Partial<IRoleFlagFormProps>) => {
        const completeProps: IRoleFlagFormProps = {
            roles: roleInspectorUtils.parseClassList(['type-body--unstepped']),
            onSubmit: jest.fn(),
            onCancel: jest.fn(),
            ...props,
        };

        return <RoleFlagForm {...completeProps} />;
    };

    it('shows the current roles of a new flag, with no change picked', () => {
        render(createTestComponent());

        expect(
            screen.getByRole('form', { name: 'Flag this element' }),
        ).toBeInTheDocument();
        expect(screen.getByLabelText('Text should be')).toHaveValue('');
        expect(
            screen.getByText('Now: type: body (exception: unstepped)'),
        ).toBeInTheDocument();
    });

    it('submits the intended role of each changed layer and the note', async () => {
        const onSubmit = jest.fn();
        render(createTestComponent({ onSubmit }));

        await userEvent.selectOptions(
            screen.getByLabelText('Text should be'),
            'supporting',
        );
        await userEvent.selectOptions(
            screen.getByLabelText('Colour should be'),
            'bg-surface-secondary',
        );
        await userEvent.selectOptions(
            screen.getByLabelText('Colour should be'),
            '',
        );
        await userEvent.type(screen.getByLabelText('Note'), 'Too large');
        await userEvent.click(
            screen.getByRole('button', { name: 'Save flag' }),
        );

        expect(onSubmit).toHaveBeenCalledWith({
            intendedRoles: { text: 'supporting' },
            note: 'Too large',
        });
    });

    it('starts from the saved values when editing a flag', async () => {
        const onSubmit = jest.fn();
        render(
            createTestComponent({
                onSubmit,
                initialValues: {
                    intendedRoles: { text: 'supporting' },
                    note: 'Too large',
                },
            }),
        );

        expect(
            screen.getByRole('form', { name: 'Edit flag' }),
        ).toBeInTheDocument();
        expect(screen.getByLabelText('Text should be')).toHaveValue(
            'supporting',
        );
        await userEvent.click(
            screen.getByRole('button', { name: 'Save flag' }),
        );

        expect(onSubmit).toHaveBeenCalledWith({
            intendedRoles: { text: 'supporting' },
            note: 'Too large',
        });
    });

    it('calls onCancel on Cancel and on Escape', async () => {
        const onCancel = jest.fn();
        render(createTestComponent({ onCancel }));

        await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        await userEvent.keyboard('{Escape}');

        expect(onCancel).toHaveBeenCalledTimes(2);
    });
});
