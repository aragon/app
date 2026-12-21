import classNames from 'classnames';
import { type ChangeEvent, type ComponentProps, useEffect, useRef, useState } from 'react';
import { AvatarIcon } from '../../avatars';
import { Button } from '../../button';
import { useGukCoreContext } from '../../gukCoreProvider';
import { Icon, IconType } from '../../icon';
import { Spinner } from '../../spinner';
import { useDataListContext } from '../dataListContext';
import { DataListFilterSort } from './dataListFilterSort';
import { DataListFilterStatus } from './dataListFilterStatus';

export interface IDataListFilterSortItem {
    /**
     * Value of the sort item.
     */
    value: string;
    /**
     * Label of the sort item.
     */
    label: string;
    /**
     * Sort item type to display the correct icon on the sort button.
     */
    type: 'ASC' | 'DESC';
}

export interface IDataListFilterProps extends Omit<ComponentProps<'div'>, 'onChange'> {
    /**
     * Placeholder of the search bar.
     */
    placeholder?: string;
    /**
     * Current value of the search bar.
     */
    searchValue?: string;
    /**
     * Callback called on search value change.
     */
    onSearchValueChange: (value?: string) => void;
    /**
     * Active sorting of the data list.
     */
    activeSort?: string;
    /**
     * Sort items displayed on the sort dropdown.
     */
    sortItems?: IDataListFilterSortItem[];
    /**
     * Callback called on sort change.
     */
    onSortChange?: (sort: string) => void;
    /**
     * Callback called on filter button click. The filter button is not displayed when the callback is not defined.
     */
    onFilterClick?: () => void;
    /**
     * Callback called on reset filters button click. The reset filters button is not displayed when the callback is not defined.
     */
    onResetFiltersClick?: () => void;
}

export const DataListFilter: React.FC<IDataListFilterProps> = (props) => {
    const {
        onFilterClick,
        searchValue = '',
        onSearchValueChange,
        placeholder,
        className,
        activeSort,
        sortItems,
        onSortChange,
        onResetFiltersClick,
        ...otherProps
    } = props;

    const [isFocused, setIsFocused] = useState(false);

    const inputRef = useRef<HTMLInputElement>(null);
    const hasSyncedTypedValueRef = useRef(false);

    // Text typed into the server-rendered input before hydration fires no change event, so the first effect hands it
    // to the consumer. The ref keeps StrictMode's second effect run from calling it again.
    useEffect(() => {
        if (hasSyncedTypedValueRef.current) {
            return;
        }

        hasSyncedTypedValueRef.current = true;
        const typedValue = inputRef.current?.value;

        if (typedValue && typedValue !== searchValue) {
            onSearchValueChange(typedValue);
        }
    }, [searchValue, onSearchValueChange]);

    const { state } = useDataListContext();

    const { copy } = useGukCoreContext();

    const handleInputFocus = () => setIsFocused(true);
    const handleInputBlur = () => setIsFocused(false);

    const handleClear = () => onSearchValueChange(undefined);

    const handleSearchValueChange = (event: ChangeEvent<HTMLInputElement>) => onSearchValueChange(event.target.value);

    const displayClearIcon = searchValue.length > 0;

    return (
        <div className={classNames('flex flex-col gap-related--8-12', className)} {...otherProps}>
            <div
                className={classNames(
                    'flex flex-row items-center rounded-control border py-control-lg pr-control-md--8-12 pl-inset-item--12-24 transition-state',
                    // The typed search reads at full strength, as in every input.
                    'border-surface-default bg-surface-primary text-surface-primary shadow-raised',
                    'type-control',
                    'hover:border-surface-hover hover:shadow-raised-strong',
                    'focus-within:border-accent-active focus-within:shadow-raised-accent-strong',
                    'focus-within:hover:border-accent-active focus-within:hover:shadow-raised-accent-strong',
                )}
            >
                {state !== 'loading' && (
                    <AvatarIcon
                        icon={IconType.SEARCH}
                        responsiveSize={{ md: 'md' }}
                        size={'sm'}
                        variant={isFocused ? 'primary' : 'neutral'}
                    />
                )}
                {state === 'loading' && (
                    <Spinner
                        className="mx-inset-tight--fixed-4 my-inset-tight--fixed-4"
                        responsiveSize={{ md: 'lg' }}
                        size="md"
                        variant="primary"
                    />
                )}
                <input
                    className={classNames(
                        'size-full search-cancel-hidden truncate bg-transparent pl-control-md caret-(--guk-bg-surface-secondary-inverse) outline-hidden',
                        'placeholder:type-control placeholder:text-surface-placeholder',
                    )}
                    onBlur={handleInputBlur}
                    onChange={handleSearchValueChange}
                    onFocus={handleInputFocus}
                    placeholder={placeholder}
                    ref={inputRef}
                    type="search"
                    value={searchValue}
                />
                {displayClearIcon && (
                    <button
                        className="mr-related--8-16 cursor-pointer p-inset-tight--fixed-10"
                        onClick={handleClear}
                        type="button"
                    >
                        <Icon className="icon-surface-default-clear" icon={IconType.REMOVE} size="sm" />
                    </button>
                )}
                <div className="flex flex-row gap-related--8-12">
                    {onFilterClick && (
                        <>
                            <Button
                                className="hidden md:flex"
                                iconLeft={IconType.FILTER}
                                onClick={onFilterClick}
                                size="md"
                                variant="tertiary"
                            >
                                {copy.dataListFilter.filter}
                            </Button>
                            <Button
                                className="md:hidden"
                                iconLeft={IconType.FILTER}
                                onClick={onFilterClick}
                                size="md"
                                variant="tertiary"
                            />
                        </>
                    )}
                    <DataListFilterSort
                        activeSort={activeSort}
                        onSortChange={onSortChange}
                        sortItems={sortItems}
                        triggerClassNames="hidden md:flex"
                        triggerLabel={copy.dataListFilter.sort}
                    />
                    <DataListFilterSort
                        activeSort={activeSort}
                        onSortChange={onSortChange}
                        sortItems={sortItems}
                        triggerClassNames="md:hidden"
                    />
                </div>
            </div>
            <DataListFilterStatus onResetFiltersClick={onResetFiltersClick} />
        </div>
    );
};
