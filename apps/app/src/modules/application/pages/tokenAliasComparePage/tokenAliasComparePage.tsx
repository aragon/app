import { tokenAliasUtils } from '../../utils/tokenAliasUtils';
import {
    loadTokenAliasSource,
    loadTokenUsageSources,
} from '../../utils/tokenAliasUtils/tokenAliasSource';
import { tokenPreviewUtils } from '../../utils/tokenPreviewUtils';
import { TokenAliasTable } from './tokenAliasTable';

const themeAxis = tokenPreviewUtils.axes.find(
    ({ attribute }) => attribute === 'theme',
);

// The default theme: what every user gets on app.aragon.org, without a preview mode.
const defaultModeLabel = 'Current (live)';

const labelOf = (mode: string) =>
    mode === tokenAliasUtils.defaultMode
        ? defaultModeLabel
        : (themeAxis?.labels?.[mode] ??
          mode.charAt(0).toUpperCase() + mode.slice(1));

/**
 * Debug page: every colour role of the GovKit semantic tokens with its alias and colour in each preview mode.
 */
export const TokenAliasComparePage: React.FC = async () => {
    const [{ defaults, modes }, sources] = await Promise.all([
        loadTokenAliasSource(),
        loadTokenUsageSources(),
    ]);
    const rows = tokenAliasUtils.buildRows(defaults, modes);
    // Without sources (a deployed build) the usage check has nothing to read and is left out.
    const usage =
        sources.length > 0
            ? tokenAliasUtils.findUsage(rows, sources)
            : undefined;

    return (
        <TokenAliasTable
            modes={modes.map(({ name }) => ({ name, label: labelOf(name) }))}
            rows={rows}
            scannedFiles={sources.length}
            usage={usage}
        />
    );
};
