import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { act, StrictMode } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { IconType } from '../../icon';
import { DataListContextProvider, type IDataListContext } from '../dataListContext';
import { dataListTestUtils } from '../dataListTestUtils';
import { DataListFilter, type IDataListFilterProps } from './dataListFilter';

jest.mock('./dataListFilterSort', () => ({
    DataListFilterSort: () => <div data-testid="sort-mock" />,
}));

jest.mock('./dataListFilterStatus', () => ({
    DataListFilterStatus: () => <div data-testid="status-mock" />,
}));

describe('<DataList.Filter /> component', () => {
    const createTestComponent = (values?: {
        props?: Partial<IDataListFilterProps>;
        context?: Partial<IDataListContext>;
    }) => {
        const completeProps: IDataListFilterProps = {
            onSearchValueChange: jest.fn(),
            ...values?.props,
        };

        return (
            <DataListContextProvider value={dataListTestUtils.generateContextValues(values?.context)}>
                <DataListFilter {...completeProps} />
            </DataListContextProvider>
        );
    };

    it('renders a search bar with a search icon', () => {
        render(createTestComponent());
        expect(screen.getByRole('searchbox')).toBeInTheDocument();
        expect(screen.getByTestId(IconType.SEARCH)).toBeInTheDocument();
    });

    it('renders the filter button when the onFilterClick property is defined', () => {
        const props = { onFilterClick: jest.fn() };
        render(createTestComponent({ props }));
        expect(screen.getByRole('button', { name: 'Filter' })).toBeInTheDocument();
    });

    it('renders the data-list sort and status components', () => {
        render(createTestComponent());
        expect(screen.getAllByTestId('sort-mock').length).toBeGreaterThan(0);
        expect(screen.getByTestId('status-mock')).toBeInTheDocument();
    });

    it('calls the onSearchValueChange callback on search value change', async () => {
        const user = userEvent.setup();
        const props = { onSearchValueChange: jest.fn() };
        const value = 't';
        render(createTestComponent({ props }));
        await user.type(screen.getByRole('searchbox'), value);
        expect(props.onSearchValueChange).toHaveBeenCalledWith(value);
    });

    it('correctly displays current search value', () => {
        const props = { searchValue: 'test-value' };
        render(createTestComponent({ props }));
        expect(screen.getByRole('searchbox')).toHaveDisplayValue(props.searchValue);
    });

    it('renders a spinner instead of the seach icon on loading state', () => {
        const context = { state: 'loading' as const };
        render(createTestComponent({ context }));
        expect(screen.queryByTestId(IconType.SEARCH)).not.toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    it('renders a clear icon button when searchValue is defined', () => {
        const props = { searchValue: 'test' };
        render(createTestComponent({ props }));
        expect(screen.getByRole('button')).toBeInTheDocument();
        expect(screen.getByTestId(IconType.REMOVE)).toBeInTheDocument();
    });

    it('calls the onSearchValueChange callback with undefined on clear icon click', async () => {
        const user = userEvent.setup();
        const props = { searchValue: 'test', onSearchValueChange: jest.fn() };
        render(createTestComponent({ props }));
        await user.click(screen.getByTestId(IconType.REMOVE));
        expect(props.onSearchValueChange).toHaveBeenCalledWith(undefined);
    });

    describe('hydration', () => {
        let container: HTMLDivElement;
        let root: Root | undefined;

        afterEach(() => {
            act(() => root?.unmount());
            root = undefined;
            container.remove();
        });

        const hydrateTestComponent = (values: {
            props: Partial<IDataListFilterProps>;
            typedValue?: string;
            strictMode?: boolean;
        }) => {
            const { props, typedValue, strictMode } = values;
            const component = createTestComponent({ props });
            const element = strictMode ? <StrictMode>{component}</StrictMode> : component;

            container = document.createElement('div');
            container.innerHTML = renderToString(element);
            document.body.appendChild(container);

            // Typing before hydration only changes the DOM: React has no listeners on the page yet.
            const input = container.querySelector('input')!;
            if (typedValue != null) {
                input.value = typedValue;
                input.dispatchEvent(new Event('input', { bubbles: true }));
            }

            act(() => {
                root = hydrateRoot(container, element);
            });
        };

        it('calls the onSearchValueChange callback with the value typed before hydration', () => {
            const props = { onSearchValueChange: jest.fn() };
            hydrateTestComponent({ props, typedValue: 'aragon' });
            expect(props.onSearchValueChange).toHaveBeenCalledTimes(1);
            expect(props.onSearchValueChange).toHaveBeenCalledWith('aragon');
        });

        it('calls the onSearchValueChange callback once in StrictMode', () => {
            const props = { onSearchValueChange: jest.fn() };
            hydrateTestComponent({ props, typedValue: 'aragon', strictMode: true });
            expect(props.onSearchValueChange).toHaveBeenCalledTimes(1);
            expect(props.onSearchValueChange).toHaveBeenCalledWith('aragon');
        });

        it('does not call the onSearchValueChange callback when nothing was typed before hydration', () => {
            const props = { onSearchValueChange: jest.fn() };
            hydrateTestComponent({ props });
            expect(props.onSearchValueChange).not.toHaveBeenCalled();
        });

        it('does not call the onSearchValueChange callback when the input already holds the search value', () => {
            const props = { searchValue: 'aragon', onSearchValueChange: jest.fn() };
            hydrateTestComponent({ props, typedValue: 'aragon' });
            expect(props.onSearchValueChange).not.toHaveBeenCalled();
        });
    });
});
