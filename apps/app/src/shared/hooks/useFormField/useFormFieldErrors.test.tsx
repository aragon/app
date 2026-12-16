import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { FormProvider, type UseFormReturn, useForm } from 'react-hook-form';
import { useFormField } from './useFormField';

// With a real react-hook-form: a field shows its error once someone could have acted on it.
describe('useFormField errors, with a real form', () => {
    type IFormData = Record<string, string>;

    const Field: React.FC<{ name: string }> = ({ name }) => {
        const { alert, value, ...field } = useFormField<IFormData, string>(
            name,
            { rules: { required: true }, label: name },
        );

        return (
            <div>
                <input aria-label={name} {...field} value={value ?? ''} />
                <p data-testid={`${name}-error`}>{alert?.message ?? ''}</p>
            </div>
        );
    };

    let form: UseFormReturn<IFormData>;
    let showLateField: (show: boolean) => void;

    const Form: React.FC = () => {
        form = useForm<IFormData>({
            mode: 'onTouched',
            defaultValues: { title: '', late: '' },
        });
        const [isLateShown, setIsLateShown] = useState(false);
        showLateField = setIsLateShown;

        return (
            <FormProvider {...form}>
                <form onSubmit={form.handleSubmit(() => undefined)}>
                    <Field name="title" />
                    {isLateShown && <Field name="late" />}
                    <button type="submit">Submit</button>
                </form>
            </FormProvider>
        );
    };

    const errorOf = (name: string) => screen.getByTestId(`${name}-error`);

    it('shows no error at mount, and shows it after a submit that fails', async () => {
        const user = userEvent.setup();
        render(<Form />);
        expect(errorOf('title')).toBeEmptyDOMElement();

        await user.click(screen.getByRole('button', { name: 'Submit' }));
        expect(errorOf('title')).not.toBeEmptyDOMElement();
    });

    it('hides the error of a field that appears after a submit, until the user acts on it', async () => {
        const user = userEvent.setup();
        render(<Form />);
        await user.click(screen.getByRole('button', { name: 'Submit' }));

        act(() => showLateField(true));
        expect(errorOf('late')).toBeEmptyDOMElement();

        // After a submit, react-hook-form validates a field on change.
        const late = screen.getByRole('textbox', { name: 'late' });
        await user.type(late, 'x');
        await user.clear(late);
        await user.tab();
        expect(errorOf('late')).not.toBeEmptyDOMElement();
    });

    it('hides the errors again once the form is reset', async () => {
        const user = userEvent.setup();
        render(<Form />);
        await user.click(screen.getByRole('button', { name: 'Submit' }));
        expect(errorOf('title')).not.toBeEmptyDOMElement();

        act(() => form.reset());
        expect(errorOf('title')).toBeEmptyDOMElement();
    });

    it('shows the error of a field on a submit after the submit state was reset, as a wizard does after each step', async () => {
        const user = userEvent.setup();
        render(<Form />);
        await user.type(screen.getByRole('textbox', { name: 'title' }), 'x');
        await user.click(screen.getByRole('button', { name: 'Submit' }));

        // The next step's field appears, then the wizard resets the submit state, keeping the values.
        act(() => showLateField(true));
        act(() => form.reset(undefined, { keepValues: true, keepDirty: true }));
        expect(errorOf('late')).toBeEmptyDOMElement();

        await user.click(screen.getByRole('button', { name: 'Submit' }));
        expect(errorOf('late')).not.toBeEmptyDOMElement();
    });

    it('shows the error of the field the user edits only, not of its sibling', async () => {
        const user = userEvent.setup();
        render(<Form />);
        act(() => showLateField(true));

        const title = screen.getByRole('textbox', { name: 'title' });
        await user.type(title, 'x');
        await user.clear(title);
        await user.tab();

        expect(errorOf('title')).not.toBeEmptyDOMElement();
        expect(errorOf('late')).toBeEmptyDOMElement();
    });
});
