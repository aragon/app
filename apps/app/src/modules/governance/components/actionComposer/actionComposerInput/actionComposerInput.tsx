import { forwardRef } from 'react';
import { AutocompleteInput } from '@/shared/components/forms/autocompleteInput';
import { useTranslations } from '@/shared/components/translationsProvider';
import { actionComposerUtils } from '../actionComposerUtils';
import type { IActionComposerInputProps } from './actionComposerInput.api';

export const ActionComposerInput = forwardRef<
    HTMLInputElement,
    IActionComposerInputProps
>((props, ref) => {
    const {
        account,
        onActionSelected,
        importedContractAbis,
        excludeActionTypes,
        allowedActions,
        entryItems,
        ...otherProps
    } = props;

    const { t } = useTranslations();

    const groups = allowedActions
        ? actionComposerUtils.getAllowedActionGroups({
              t,
              account,
              allowedActions,
          })
        : actionComposerUtils.getActionGroups({
              account,
              abis: importedContractAbis,
          });

    const items = allowedActions
        ? actionComposerUtils.getAllowedActionItems({
              t,
              account,
              allowedActions,
              excludeActionTypes,
          })
        : actionComposerUtils.getActionItems({
              t,
              account,
              abis: importedContractAbis,
              excludeActionTypes,
              entryItems,
          });

    const handleActionSelected = (itemId: string, inputValue: string) => {
        const action = items.find((item) => item.id === itemId)!;
        onActionSelected(action, inputValue);
    };

    return (
        <AutocompleteInput
            activateFirstMatch={true}
            groups={groups}
            items={items}
            keepMenuBelow={true}
            keepOpenOnSelect={true}
            onChange={handleActionSelected}
            placeholder={t('app.governance.actionComposer.input.placeholder')}
            ref={ref}
            selectItemLabel={t(
                'app.governance.actionComposer.input.selectItem',
            )}
            {...otherProps}
        />
    );
});

ActionComposerInput.displayName = 'ActionComposerInput';
