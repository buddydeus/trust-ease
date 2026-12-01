/**
 * 新建事项向导外壳：由文案驱动且不依赖路由，可在弹层、堆栈或 Storybook 中独立渲染。
 */
import { memo, useState, useRef } from 'react';
import { ScrollView } from 'react-native';

import { AppScreen, BackButton } from '../../components';
import { useI18n } from '../../i18n';
import { getUnavailableNewHelperIds } from '../../store/trust/items';
import {
  CardTitleText,
  MetaMutedText,
  PrimaryOnAccentLabel,
  ScreenTitleText
} from '../../theme';

import {
  FormFieldCard,
  FormTextInput,
  HelperActionButton,
  HelperChoiceButton,
  HelperChoiceList,
  OnlineTemplateCard,
  OfflineKindCard,
  OnlineKindCard,
  SaveButton,
  StepCurrentValue,
  SummaryTextInput,
  TypeChoiceRow,
  TypeSectionCard,
  ValidationText,
  WizardStepCard
} from './item-form.styled';

export interface IItemFormValues {
  title: string;
  kind: 'offline' | 'online';
  summary: string;
  helperIds: string[];
  fileClue?: string;
}

export interface IItemFormHelperChoice {
  id: string;
  displayName: string;
  relationship: string;
}

/**
 * `ItemFormScreen` 使用的本地化文案。
 */
export interface IItemFormScreenCopy {
  /** 屏幕标题。 */
  title: string;
  /** 类型卡片上方的分区标签。 */
  typeLabel: string;
  /** 标题输入标签。 */
  titleLabel: string;
  /** 标题输入占位。 */
  titlePlaceholder: string;
  /** 摘要输入标签。 */
  summaryLabel: string;
  /** 摘要输入占位。 */
  summaryPlaceholder: string;
  /** 线上事项摘要输入标签。 */
  onlineSummaryLabel?: string;
  /** 线上事项摘要输入占位。 */
  onlineSummaryPlaceholder?: string;
  /** 线下类型卡片标题。 */
  offlineTitle: string;
  /** 线下类型卡片说明。 */
  offlineSummary: string;
  /** 线上类型卡片标题。 */
  onlineTitle: string;
  /** 线上类型卡片说明。 */
  onlineSummary: string;
  /** 向导步骤标签。 */
  stepLabel: string;
  /** 向导步骤值文案。 */
  stepValue: string;
  /** 联系人选择分区标题。 */
  helperSectionLabel?: string;
  /** 线上事项联系人分区标题。 */
  onlineHelperSectionLabel?: string;
  /** 没有联系人时的提示。 */
  helperEmptyText?: string;
  /** 新增联系人按钮文案。 */
  addHelperAction?: string;
  /** 线上事项模板标题。 */
  onlineTemplateTitle?: string;
  /** 线上事项模板说明。 */
  onlineTemplateBody?: string;
  /** 保存按钮文案。 */
  saveAction: string;
  /** 标题必填错误。 */
  titleRequired: string;
}

/**
 * `ItemFormScreen` 的 props。
 */
export interface IItemFormScreenProps {
  /** 表单初始值；传入时可用于编辑模式。 */
  initialValues?: IItemFormValues;
  /** 可供关联到事项的 active 协助人。 */
  helperChoices?: IItemFormHelperChoice[];
  /** 提交已验证的表单值。 */
  onSubmit?: (values: IItemFormValues) => Promise<void> | void;
  /** 点击返回时调用；二级路由传入。 */
  onBack?: () => void;
  /** 点击新增联系人时调用。 */
  onCreateHelper?: () => void;
  onReload?: () => void;
  /** 可选本地化文案；省略时使用内置默认。 */
  copy?: IItemFormScreenCopy;
}

/**
 * 新建事项向导（首步界面）。
 *
 * @param props - `IItemFormScreenProps`
 * @returns 已 memo 的表单页元素。
 */
export const ItemFormScreen = memo<IItemFormScreenProps>(
  ({
    initialValues,
    helperChoices = [],
    onSubmit,
    onBack,
    onCreateHelper,
    onReload,
    copy
  } = {}) => {
    const { getMessage } = useI18n();
    const [title, setTitle] = useState(initialValues?.title ?? '');
    const [kind, setKind] = useState<IItemFormValues['kind']>(
      initialValues?.kind ?? 'offline'
    );
    const [summary, setSummary] = useState(initialValues?.summary ?? '');
    const [fileClue, setFileClue] = useState(initialValues?.fileClue ?? '');
    const [saveFailed, setSaveFailed] = useState(false);
    const saving = useRef(false);
    const [helperIds, setHelperIds] = useState(initialValues?.helperIds ?? []);
    const [titleErrorVisible, setTitleErrorVisible] = useState(false);
    const isOnline = kind === 'online';
    const unavailableIds = getUnavailableNewHelperIds(
      helperIds,
      initialValues?.helperIds ?? [],
      helperChoices
    );

    const toggleHelper = (helperId: string) => {
      setHelperIds(currentIds =>
        currentIds.includes(helperId)
          ? currentIds.filter(currentId => currentId !== helperId)
          : [...currentIds, helperId]
      );
    };

    const handleSubmit = async () => {
      if (saving.current) return;
      const normalizedTitle = title.trim();

      if (!normalizedTitle) {
        setTitleErrorVisible(true);
        return;
      }

      setTitleErrorVisible(false);
      saving.current = true;
      setSaveFailed(false);
      try {
        await onSubmit?.({
          title: normalizedTitle,
          kind,
          summary: summary.trim(),
          ...(fileClue.trim() || initialValues?.fileClue !== void 0
            ? { fileClue: fileClue.trim() }
            : {}),
          helperIds
        });
      } catch {
        setSaveFailed(true);
      } finally {
        saving.current = false;
      }
    };

    return (
      <AppScreen>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 24 }}
        >
          {onBack ? <BackButton onPress={onBack} /> : null}
          <ScreenTitleText>
            {copy?.title || getMessage('itemForm.title')}
          </ScreenTitleText>
          <FormFieldCard>
            <MetaMutedText>
              {copy?.titleLabel || getMessage('itemForm.titleLabel')}
            </MetaMutedText>
            <FormTextInput
              placeholder={
                copy?.titlePlaceholder ||
                getMessage('itemForm.titlePlaceholder')
              }
              value={title}
              onChangeText={setTitle}
            />
            {titleErrorVisible ? (
              <ValidationText>
                {copy?.titleRequired || getMessage('itemForm.titleRequired')}
              </ValidationText>
            ) : null}
          </FormFieldCard>
          <TypeSectionCard>
            <MetaMutedText>
              {copy?.typeLabel || getMessage('itemForm.typeLabel')}
            </MetaMutedText>
            <TypeChoiceRow>
              <OfflineKindCard
                accessibilityState={{ selected: kind === 'offline' }}
                accessibilityRole="button"
                selected={kind === 'offline'}
                onPress={() => setKind('offline')}
              >
                <CardTitleText>
                  {copy?.offlineTitle || getMessage('itemForm.offlineTitle')}
                </CardTitleText>
                <MetaMutedText marginTop={6}>
                  {copy?.offlineSummary ||
                    getMessage('itemForm.offlineSummary')}
                </MetaMutedText>
              </OfflineKindCard>
              <OnlineKindCard
                accessibilityState={{ selected: kind === 'online' }}
                accessibilityRole="button"
                selected={kind === 'online'}
                onPress={() => setKind('online')}
              >
                <CardTitleText>
                  {copy?.onlineTitle || getMessage('itemForm.onlineTitle')}
                </CardTitleText>
                <MetaMutedText marginTop={6}>
                  {copy?.onlineSummary || getMessage('itemForm.onlineSummary')}
                </MetaMutedText>
              </OnlineKindCard>
            </TypeChoiceRow>
          </TypeSectionCard>
          <FormFieldCard>
            <MetaMutedText>
              {isOnline
                ? copy?.onlineSummaryLabel ||
                  getMessage('itemForm.onlineSummaryLabel')
                : copy?.summaryLabel || getMessage('itemForm.summaryLabel')}
            </MetaMutedText>
            <SummaryTextInput
              multiline
              placeholder={
                isOnline
                  ? copy?.onlineSummaryPlaceholder ||
                    getMessage('itemForm.onlineSummaryPlaceholder')
                  : copy?.summaryPlaceholder ||
                    getMessage('itemForm.summaryPlaceholder')
              }
              value={summary}
              onChangeText={setSummary}
            />
          </FormFieldCard>
          <FormFieldCard>
            <MetaMutedText>{getMessage('plan.fileClue')}</MetaMutedText>
            <FormTextInput
              accessibilityLabel={getMessage('plan.fileClue')}
              placeholder={getMessage('plan.fileClueHint')}
              value={fileClue}
              onChangeText={setFileClue}
            />
          </FormFieldCard>
          {isOnline ? (
            <OnlineTemplateCard>
              <MetaMutedText>
                {getMessage('itemForm.onlineTemplateLabel')}
              </MetaMutedText>
              <StepCurrentValue>
                {copy?.onlineTemplateTitle ||
                  getMessage('itemForm.onlineTemplateTitle')}
              </StepCurrentValue>
              <MetaMutedText marginTop={8}>
                {copy?.onlineTemplateBody ||
                  getMessage('itemForm.onlineTemplateBody')}
              </MetaMutedText>
            </OnlineTemplateCard>
          ) : null}
          <WizardStepCard>
            <MetaMutedText>
              {isOnline
                ? copy?.onlineHelperSectionLabel ||
                  getMessage('itemForm.onlineHelperSectionLabel')
                : copy?.stepLabel || getMessage('itemForm.stepLabel')}
            </MetaMutedText>
            <StepCurrentValue>
              {isOnline
                ? copy?.helperSectionLabel ||
                  getMessage('itemForm.helperSectionLabel')
                : copy?.stepValue || getMessage('itemForm.stepValue')}
            </StepCurrentValue>
            {helperChoices.length > 0 ? (
              <HelperChoiceList>
                {helperChoices.map(helper => (
                  <HelperChoiceButton
                    accessibilityRole="button"
                    key={helper.id}
                    selected={helperIds.includes(helper.id)}
                    onPress={() => toggleHelper(helper.id)}
                  >
                    <CardTitleText>{helper.displayName}</CardTitleText>
                    <MetaMutedText marginTop={4}>
                      {helper.relationship}
                    </MetaMutedText>
                  </HelperChoiceButton>
                ))}
              </HelperChoiceList>
            ) : (
              <MetaMutedText marginTop={10}>
                {copy?.helperEmptyText ||
                  getMessage('itemForm.helperEmptyText')}
              </MetaMutedText>
            )}
            {unavailableIds.length > 0 && (
              <HelperActionButton
                accessibilityRole="button"
                onPress={() =>
                  setHelperIds(ids =>
                    ids.filter(id => !unavailableIds.includes(id))
                  )
                }
              >
                <MetaMutedText>
                  {getMessage('itemForm.removeUnavailable').replace(
                    '{count}',
                    String(unavailableIds.length)
                  )}
                </MetaMutedText>
              </HelperActionButton>
            )}
            {onCreateHelper ? (
              <HelperActionButton
                accessibilityRole="button"
                onPress={onCreateHelper}
              >
                <MetaMutedText>
                  {copy?.addHelperAction ||
                    getMessage('itemForm.addHelperAction')}
                </MetaMutedText>
              </HelperActionButton>
            ) : null}
          </WizardStepCard>
          {saveFailed ? (
            <ValidationText accessibilityRole="alert">
              {getMessage('plan.saveError')}
            </ValidationText>
          ) : null}
          {saveFailed && onReload ? (
            <HelperActionButton accessibilityRole="button" onPress={onReload}>
              <MetaMutedText>{getMessage('plan.reloadItem')}</MetaMutedText>
            </HelperActionButton>
          ) : null}
          <SaveButton
            accessibilityRole="button"
            accessibilityLabel={
              copy?.saveAction || getMessage('itemForm.saveAction')
            }
            onPress={handleSubmit}
          >
            <PrimaryOnAccentLabel>
              {copy?.saveAction || getMessage('itemForm.saveAction')}
            </PrimaryOnAccentLabel>
          </SaveButton>
        </ScrollView>
      </AppScreen>
    );
  }
);

ItemFormScreen.displayName = 'ItemFormScreen';
