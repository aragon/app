import { Tag } from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import type { IRoleInspectorBoxProps } from './roleInspectorBox.api';

/**
 * Outlines an element of the page, over it and without catching the pointer.
 */
export const RoleInspectorBox: React.FC<IRoleInspectorBoxProps> = (props) => {
    const { rect, variant } = props;
    const { top, left, width, height } = rect;

    return (
        <div
            aria-hidden={variant === 'inspected'}
            className={classNames('pointer-events-none fixed ring-2', {
                'z-[60] ring-accent-focus': variant === 'inspected',
                'z-[59] ring-warning-focus': variant === 'flagged',
            })}
            style={{ top, left, width, height }}
        >
            {variant === 'flagged' && (
                <Tag
                    className="absolute top-0 right-0 -translate-y-1/2"
                    label="Flagged"
                    variant="warning"
                />
            )}
        </div>
    );
};
