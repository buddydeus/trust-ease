import { memo, useState } from 'react';

import { AppCard, AppScreen } from '../../components';
import { useI18n } from '../../i18n';
import { ScreenTitleText } from '../../theme';

import { LanguagePicker } from './LanguagePicker';
import { MyScreenCardStack, MyScreenScroll } from './my.styled';
import { SkinPicker } from './SkinPicker';
import { SkinRuntimeStatus } from './SkinRuntimeStatus';
import { type IMyScreenProps } from './types';

export type { IMyScreenCopy, IMyScreenProps, ISkinOption } from './types';

/**
 * 「我的」页汇集语言、皮肤和本地备份。
 *
 * @param props - `IMyScreenProps`
 * @returns 已 memo 的我的页元素。
 */
export const MyScreen = memo<IMyScreenProps>(
  ({
    copy,
    onUseSystemLocale,
    onSetManualLocale,
    skinOptions = [],
    activeSkinId,
    skinRuntimeStatus,
    onSetActiveSkin,
    backupPanel
  } = {}) => {
    const { getMessage } = useI18n();

    const [isLanguagePickerOpen, setIsLanguagePickerOpen] = useState(false);
    const [isSkinPickerOpen, setIsSkinPickerOpen] = useState(false);
    const resolvedSkinRuntimeStatus = skinRuntimeStatus ?? {
      activeSkinId: activeSkinId || 'skin-001',
      skinInitStatus: 'ready',
      skinInitUsedFallback: false,
      skinPackageStates: {
        [`${activeSkinId || 'skin-001'}@1.0.0`]: 'ready'
      }
    };

    return (
      <AppScreen style={{ paddingBottom: 0 }}>
        <MyScreenScroll testID="my-screen-scroll">
          <ScreenTitleText>
            {copy?.title || getMessage('my.title')}
          </ScreenTitleText>
          <MyScreenCardStack>
            {backupPanel}
            <AppCard>
              <LanguagePicker
                copy={copy}
                isOpen={isLanguagePickerOpen}
                onToggle={() => setIsLanguagePickerOpen(value => !value)}
                onClose={() => setIsLanguagePickerOpen(false)}
                onUseSystemLocale={onUseSystemLocale}
                onSetManualLocale={onSetManualLocale}
              />
            </AppCard>
            <AppCard>
              <SkinRuntimeStatus
                copy={copy}
                skinOptions={skinOptions}
                status={resolvedSkinRuntimeStatus}
              />
            </AppCard>
            <AppCard>
              <SkinPicker
                copy={copy}
                skinOptions={skinOptions}
                activeSkinId={activeSkinId}
                isOpen={isSkinPickerOpen}
                onToggle={() => setIsSkinPickerOpen(value => !value)}
                onClose={() => setIsSkinPickerOpen(false)}
                onSetActiveSkin={onSetActiveSkin}
              />
            </AppCard>
          </MyScreenCardStack>
        </MyScreenScroll>
      </AppScreen>
    );
  }
);

MyScreen.displayName = 'MyScreen';
