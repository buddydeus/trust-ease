import { memo, useMemo } from 'react';

import { createExpoBackupFileAdapter } from '../../appSupport/tabs/backupFileAdapter';
import { useI18n } from '../../i18n';
import { BackupPanel } from '../../pages/my/BackupPanel';
import { MyScreen } from '../../pages/my/MyScreen';
import { loadConfiguredBundledSkinPackages } from '../../skin';
import { useAppStore } from '../../store';
import type { ILocalTrustBackupFileAdapter } from '../../store/trust/backup';
export interface IMyRouteProps {
  backupFileAdapter?: ILocalTrustBackupFileAdapter;
}

const MyRoute = memo<IMyRouteProps>(({ backupFileAdapter }) => {
  const { setManualLocale, useSystemLocale } = useI18n();
  const activeSkinId = useAppStore(state => state.activeSkinId);
  const skinInitStatus = useAppStore(state => state.skinInitStatus);
  const skinInitUsedFallback = useAppStore(state => state.skinInitUsedFallback);
  const skinPackageStates = useAppStore(state => state.skinPackageStates);
  const setActiveSkinId = useAppStore(state => state.setActiveSkinId);

  const fileAdapter = useMemo(
    () => backupFileAdapter || createExpoBackupFileAdapter(),
    [backupFileAdapter]
  );
  const skinOptions = loadConfiguredBundledSkinPackages().map(skinPackage => ({
    skinId: skinPackage.manifest.skinId,
    displayName: skinPackage.manifest.displayName,
    compatibility: skinPackage.compatibility
  }));

  return (
    <MyScreen
      onSetManualLocale={setManualLocale}
      onUseSystemLocale={useSystemLocale}
      backupPanel={<BackupPanel adapter={fileAdapter} />}
      activeSkinId={activeSkinId}
      skinRuntimeStatus={{
        activeSkinId,
        skinInitStatus,
        skinInitUsedFallback,
        skinPackageStates
      }}
      skinOptions={skinOptions}
      onSetActiveSkin={setActiveSkinId}
    />
  );
});

MyRoute.displayName = 'MyRoute';

export default MyRoute;
