'use client';

import { Card, Heading } from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import Image from 'next/image';
import type { ComponentProps } from 'react';

export interface IPageAsideCardProps extends ComponentProps<'div'> {
    /**
     * Title of the card.
     */
    title: string;
    /**
     * Icon to be displayed on the card.
     */
    icon?: string;
}

export const PageAsideCard: React.FC<IPageAsideCardProps> = (props) => {
    const { children, className, title, icon, ...otherProps } = props;

    return (
        <Card
            className={classNames(
                'flex shrink-0 flex-col gap-related--fixed-8 p-inset-surface-wide',
                className,
            )}
            {...otherProps}
        >
            <div className="flex items-center justify-between gap-related--fixed-8">
                <Heading as="h3" typeClassName="type-title-group">
                    {title}
                </Heading>
                {icon && (
                    <Image
                        alt={title}
                        className="w-8 rounded-round"
                        src={icon}
                    />
                )}
            </div>
            {children}
        </Card>
    );
};
