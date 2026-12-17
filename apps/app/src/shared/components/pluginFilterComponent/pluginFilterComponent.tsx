import { Dropdown, Toggle, ToggleGroup } from '@aragon/gov-ui-kit';
import { createPortal } from 'react-dom';
import { usePageMainHeaderSlot } from '@/shared/components/page/pageMain/pageMainHeaderSlot';
import { useFilterUrlParam } from '@/shared/hooks/useFilterUrlParam';
import { pluginRegistryUtils } from '@/shared/utils/pluginRegistryUtils';
import { PluginSingleComponent } from '../pluginSingleComponent';
import type {
    IFilterComponentPlugin,
    IPluginFilterComponentProps,
} from './pluginFilterComponent.api';

export const pluginFilterComponentFilterParam = 'plugin';

export const PluginFilterComponent = <
    TMeta extends object,
    TProps extends object,
>(
    props: IPluginFilterComponentProps<TMeta, TProps>,
) => {
    const {
        slotId,
        plugins = [],
        value,
        onValueChange,
        searchParamName = pluginFilterComponentFilterParam,
        variant = 'tab',
        Fallback,
        renderContent,
        ...otherProps
    } = props;

    const supportedPlugins =
        slotId == null
            ? plugins
            : plugins.filter(
                  (plugin) =>
                      plugin.renderContent != null ||
                      pluginRegistryUtils.getSlotComponent({
                          slotId,
                          pluginId: plugin.id,
                      }) != null,
              );

    // The components renders null if there is no fallback specified for the slot-id AND the slot has no supported plugins.
    const hasNoContent = Fallback == null && !supportedPlugins.length;

    // The component renders a single slot component in two cases:
    // 1 - The fallback is not specified and the slot has only one supported plugin
    // 2 - The slot has one plugin and the fallback is specified
    const isSingleComponent =
        (supportedPlugins.length === 1 && Fallback == null) ||
        (plugins.length === 1 && Fallback != null);

    // Inside a `Page.Main` with a header, the dropdown sits beside the header actions, at their size.
    const headerSlot = usePageMainHeaderSlot();

    const fallbackValue = value?.uniqueId ?? plugins[0]?.uniqueId;
    const [activePlugin, setActivePlugin] = useFilterUrlParam({
        fallbackValue,
        enableUrlUpdate:
            onValueChange == null && !hasNoContent && !isSingleComponent,
        name: searchParamName,
        validValues: plugins.map((plugin) => plugin.uniqueId),
    });

    const handleChange = (uniqueId?: string) => {
        if (!uniqueId || uniqueId === activePlugin) {
            return;
        }

        const plugin = plugins.find((p) => p.uniqueId === uniqueId);
        if (!plugin) {
            return;
        }

        setActivePlugin(uniqueId);
        onValueChange?.(plugin);
    };

    const activePluginRecord = plugins.find(
        (plugin) => plugin.uniqueId === activePlugin,
    );

    const getPluginContent = (
        plugin: IFilterComponentPlugin<TMeta, TProps>,
    ) => {
        if (renderContent != null) {
            return renderContent(plugin);
        }

        if (plugin.renderContent != null) {
            return plugin.renderContent();
        }

        if (slotId == null) {
            return null;
        }

        return (
            <PluginSingleComponent
                Fallback={Fallback}
                plugin={plugin.meta}
                pluginId={plugin.id}
                slotId={slotId}
                {...plugin.props}
                {...otherProps}
            />
        );
    };

    if (hasNoContent) {
        return null;
    }

    if (isSingleComponent) {
        const singlePlugin =
            supportedPlugins.length === 1 ? supportedPlugins[0] : plugins[0];

        return getPluginContent(singlePlugin);
    }

    const dropdown = (
        <Dropdown.Container
            label={activePluginRecord?.label}
            size={headerSlot == null ? 'lg' : 'md'}
        >
            {plugins.map(({ uniqueId, label, className }) => (
                <Dropdown.Item
                    className={className}
                    key={uniqueId}
                    onSelect={() => handleChange(uniqueId)}
                    selected={uniqueId === activePlugin}
                >
                    {label}
                </Dropdown.Item>
            ))}
        </Dropdown.Container>
    );

    if (variant === 'dropdown' && headerSlot != null) {
        return (
            <>
                {headerSlot.element != null &&
                    createPortal(dropdown, headerSlot.element)}
                {activePluginRecord != null &&
                    getPluginContent(activePluginRecord)}
            </>
        );
    }

    return (
        <div className="flex flex-col gap-related--8-12">
            {variant === 'dropdown' ? (
                <div>
                    <Dropdown.Container label={activePluginRecord?.label}>
                        {plugins.map(({ uniqueId, label, className }) => (
                            <Dropdown.Item
                                className={className}
                                key={uniqueId}
                                onSelect={() => handleChange(uniqueId)}
                                selected={uniqueId === activePlugin}
                            >
                                {label}
                            </Dropdown.Item>
                        ))}
                    </Dropdown.Container>
                </div>
            ) : (
                <ToggleGroup
                    isMultiSelect={false}
                    onChange={handleChange}
                    value={activePlugin}
                >
                    {plugins.map(({ uniqueId, label, className }) => (
                        <Toggle
                            className={className}
                            key={uniqueId}
                            label={label}
                            value={uniqueId}
                        />
                    ))}
                </ToggleGroup>
            )}

            {activePluginRecord != null && getPluginContent(activePluginRecord)}
        </div>
    );
};
