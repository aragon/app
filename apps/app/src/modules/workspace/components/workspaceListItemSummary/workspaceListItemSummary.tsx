import { type ITagProps, Tag } from '@aragon/gov-ui-kit';
import type { ReactNode } from 'react';

export interface IWorkspaceListItemSummaryProps {
    /**
     * Avatar or icon leading the row.
     */
    avatar: ReactNode;
    /**
     * What the row is about. Kept on one line, a longer one being truncated.
     */
    title: ReactNode;
    /**
     * Identifier displayed after the title in a muted tone, e.g. the slug of a proposal. Never truncated.
     */
    identifier?: string;
    /**
     * Line displayed below the title, truncated like it.
     */
    description?: string | null;
    /**
     * Value displayed at the end of the row, e.g. the amount of a transfer.
     */
    value?: string;
    /**
     * Tag displayed at the end of the row, e.g. a status.
     */
    tag?: ITagProps;
}

/**
 * Summary of a row of the workspace lists: an avatar, a title with its identifier, a description, and a value or
 * a tag at the end. It only lays the row out, so the same summary heads an accordion item and fills a data-list
 * item, and the lists of a workspace read alike.
 */
export const WorkspaceListItemSummary: React.FC<
    IWorkspaceListItemSummaryProps
> = (props) => {
    const { avatar, title, identifier, description, value, tag } = props;

    return (
        // Baseline row: the value, the tag and the accordion chevron sit on the title's first line; the avatar stays
        // centred on the whole row.
        <div className="flex min-w-0 grow items-baseline gap-x-related--12-16">
            {avatar != null && (
                <span className="flex shrink-0 self-center">{avatar}</span>
            )}
            <div className="flex min-w-0 grow flex-col items-start gap-y-tight--2-4">
                <div className="flex max-w-full gap-x-phrase--fixed-6 text-left type-title-item text-surface-primary">
                    <span className="truncate">{title}</span>
                    {identifier != null && (
                        <span className="shrink-0 text-surface-secondary">
                            {identifier}
                        </span>
                    )}
                </div>
                {description != null && (
                    <p className="max-w-full truncate text-left type-caption--list-date text-surface-secondary">
                        {description}
                    </p>
                )}
            </div>
            {value != null && (
                <span className="shrink-0 truncate type-supporting--row-value text-surface-primary">
                    {value}
                </span>
            )}
            {tag != null && (
                // A zero-height box on the title's baseline: the 24px tag centres on the 20px title line and
                // overflows it, so it never pushes the row's content down.
                <span className="flex max-h-0 shrink-0 items-center type-title-item">
                    <span aria-hidden={true}>{'\u200B'}</span>
                    <Tag className="shrink-0" {...tag} />
                </span>
            )}
        </div>
    );
};
