import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { ActionFormFieldGroup } from './actionFormFieldGroup';

describe('<ActionFormFieldGroup /> component', () => {
    it("lays out its children as the action form's column does, and takes a ref", () => {
        const ref = createRef<HTMLDivElement>();
        render(
            <ActionFormFieldGroup ref={ref}>
                <p>Pick a gauge</p>
            </ActionFormFieldGroup>,
        );

        const group = screen.getByText('Pick a gauge').parentElement;
        expect(group).toBe(ref.current);
        expect(group).toHaveClass(
            'flex',
            'w-full',
            'flex-col',
            'items-start',
            'gap-y-section--24-32',
        );
    });
});
