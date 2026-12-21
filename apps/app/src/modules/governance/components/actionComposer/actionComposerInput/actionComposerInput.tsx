import { forwardRef } from 'react';
import { useDao } from '@/shared/api/daoService';
import { AutocompleteInput } from '@/shared/components/forms/autocompleteInput';
import { useTranslations } from '@/shared/components/translationsProvider';
import { actionComposerUtils } from '../actionComposerUtils';
import type { IActionComposerInputProps } from './actionComposerInput.api';

export const ActionComposerInput = forwardRef<
    HTMLInputElement,
    IActionComposerInputProps
>((props, ref) => {
    const {
        daoId,
        onActionSelected,
        nativeItems,
        nativeGroups,
        importedContractAbis,
        excludeActionTypes,
        allowedActions,
        accountAddress,
        entryItems,
        ...otherProps
    } = props;

    const daoUrlParams = { id: daoId ?? '' };
    const { data: dao } = useDao(
        { urlParams: daoUrlParams },
        { enabled: daoId != null },
    );

    const { t } = useTranslations();

    const groups = allowedActions
        ? actionComposerUtils.getAllowedActionGroups({ t, dao, allowedActions })
        : actionComposerUtils.getActionGroups({
              t,
              dao,
              abis: importedContractAbis,
              nativeGroups,
          });

    const items = allowedActions
        ? actionComposerUtils.getAllowedActionItems({
              t,
              dao,
              nativeItems,
              allowedActions,
          })
        : actionComposerUtils.getActionItems({
              t,
              dao,
              abis: importedContractAbis,
              nativeItems,
              excludeActionTypes,
              accountAddress,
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
