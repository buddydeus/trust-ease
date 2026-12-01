import { fireEvent, render, screen, waitFor } from '../../support/render-app';
import { act } from '@testing-library/react-native';
import { useCommandFeedback } from '../../../src/appSupport/usePlanCommand';
import { changePlan } from '../../../src/store/trust/repository';

let mockSearchParams: Record<string, string> = {};

jest.mock('expo-crypto', () => ({ randomUUID: () => 'unique-contact' }));

jest.mock('expo-router', () => ({
  router: {
    canGoBack: jest.fn(() => false),
    back: jest.fn(),
    push: jest.fn(),
    replace: jest.fn()
  },
  useLocalSearchParams: () => mockSearchParams
}));

import { router } from 'expo-router';

import HelpersRoute from '../../../src/app/helpers';
import EditHelperRoute from '../../../src/app/helpers/[id]';
import NewHelperRoute from '../../../src/app/helpers/new';
import {
  HelperFormScreen,
  type IHelperFormValues
} from '../../../src/pages/helpers/HelperFormScreen';
import { HelpersScreen } from '../../../src/pages/helpers/HelpersScreen';
import {
  createDefaultTrustDataSnapshot,
  loadTrustDataSnapshot,
  saveTrustDataSnapshot
} from '../../../src/store/trust';

const listCopy = {
  title: '托付协助人',
  createLabel: '新增协助人',
  emptyTitle: '还没有协助人',
  emptyBody: '先记录一个你信任的人，后续可以关联到重要事项。',
  localOnlyNotice: '这里只是本地记录，不会自动发送消息或产生法律授权。',
  editAction: '编辑',
  archiveAction: '删除'
};

const formCopy = {
  title: '协助人资料',
  displayNameLabel: '姓名',
  displayNamePlaceholder: '例如：林杉',
  relationshipLabel: '关系',
  relationshipPlaceholder: '例如：朋友、家人',
  contactMethodLabel: '联系方法',
  contactMethodPlaceholder: '电话、邮箱或其他方式',
  notesLabel: '说明',
  notesPlaceholder: '希望 TA 如何协助',
  localOnlyNotice: 'App 只会保存本地记录，不会自动联系对方。',
  saveAction: '保存',
  displayNameRequired: '请填写协助人姓名',
  contactMethodRequired: '请填写联系方法'
};

const activeHelpers = [
  {
    id: 'helper-1',
    displayName: '林杉',
    relationship: '朋友',
    contactMethod: 'phone:13800000000',
    notes: '优先联系'
  },
  {
    id: 'helper-2',
    displayName: '周宁',
    relationship: '家人',
    contactMethod: 'email:zhou@example.com',
    notes: '协助处理宠物照料'
  }
];

beforeEach(async () => {
  mockSearchParams = {};
  await saveTrustDataSnapshot(createDefaultTrustDataSnapshot());
  (router.canGoBack as jest.Mock).mockReturnValue(false);
  (router.back as jest.Mock).mockClear();
  (router.push as jest.Mock).mockClear();
  (router.replace as jest.Mock).mockClear();
});

test('renders helper empty state and create action', () => {
  render(<HelpersScreen copy={listCopy} helpers={[]} />);

  expect(screen.getByText('托付协助人')).toBeTruthy();
  expect(screen.getByText('还没有协助人')).toBeTruthy();
  expect(
    screen.getByText('先记录一个你信任的人，后续可以关联到重要事项。')
  ).toBeTruthy();
  expect(
    screen.getByText('这里只是本地记录，不会自动发送消息或产生法律授权。')
  ).toBeTruthy();
  expect(screen.getByRole('button', { name: '新增协助人' })).toBeTruthy();
});

test('helper list exposes a back action when provided', () => {
  const onBack = jest.fn();

  render(<HelpersScreen copy={listCopy} helpers={[]} onBack={onBack} />);

  fireEvent.press(screen.getByRole('button', { name: '返回' }));

  expect(onBack).toHaveBeenCalledTimes(1);
});

test('renders active helpers and calls edit/delete callbacks from swipe actions', () => {
  const onEditHelper = jest.fn();
  const onArchiveHelper = jest.fn();

  render(
    <HelpersScreen
      copy={listCopy}
      helpers={activeHelpers}
      onEditHelper={onEditHelper}
      onArchiveHelper={onArchiveHelper}
    />
  );

  expect(screen.getByText('林杉')).toBeTruthy();
  expect(screen.getByText('朋友')).toBeTruthy();
  expect(screen.getByText('电话: 13800000000')).toBeTruthy();
  expect(screen.getByText('周宁')).toBeTruthy();
  expect(screen.getByTestId('helper-swipe-row-helper-1')).toBeTruthy();

  fireEvent.press(screen.getAllByText('编辑')[0]);
  fireEvent.press(screen.getAllByText('删除')[0]);

  expect(onEditHelper).toHaveBeenCalledWith('helper-1');
  expect(onArchiveHelper).toHaveBeenCalledWith('helper-1');
});

test('helper groups can be collapsed by relationship', () => {
  render(<HelpersScreen copy={listCopy} helpers={activeHelpers} />);

  expect(screen.getByText('林杉')).toBeTruthy();

  fireEvent.press(screen.getByText('朋友'));

  expect(screen.queryByText('林杉')).toBeNull();
  expect(screen.getByText('周宁')).toBeTruthy();
});

test('helper form blocks missing required fields before submit', () => {
  const onSubmit = jest.fn();

  render(<HelperFormScreen copy={formCopy} onSubmit={onSubmit} />);

  fireEvent.press(screen.getByRole('button', { name: '保存' }));

  expect(screen.getByText('请填写协助人姓名')).toBeTruthy();
  expect(onSubmit).not.toHaveBeenCalled();

  fireEvent.changeText(screen.getByPlaceholderText('例如：林杉'), '林杉');
  fireEvent.press(screen.getByRole('button', { name: '保存' }));

  expect(screen.getByText('请填写联系方法')).toBeTruthy();
  expect(onSubmit).not.toHaveBeenCalled();
});

test('helper form submits trimmed helper values', () => {
  const onSubmit = jest.fn<void, [IHelperFormValues]>();

  render(<HelperFormScreen copy={formCopy} onSubmit={onSubmit} />);

  fireEvent.changeText(screen.getByPlaceholderText('例如：林杉'), '  林杉  ');
  fireEvent.changeText(
    screen.getByPlaceholderText('例如：朋友、家人'),
    '  朋友  '
  );
  fireEvent.changeText(
    screen.getByPlaceholderText('电话、邮箱或其他方式'),
    '  phone:13800000000  '
  );
  fireEvent.changeText(
    screen.getByPlaceholderText('希望 TA 如何协助'),
    '  优先联系  '
  );
  fireEvent.press(screen.getByRole('button', { name: '保存' }));

  expect(onSubmit).toHaveBeenCalledWith({
    displayName: '林杉',
    relationship: '朋友',
    contactMethod: 'phone:13800000000',
    contactMethods: [
      {
        type: 'phone',
        value: '13800000000'
      }
    ],
    notes: '优先联系'
  });
});

test('helper form supports default relationship choices and multiple contact methods', () => {
  const onSubmit = jest.fn<void, [IHelperFormValues]>();

  render(<HelperFormScreen copy={formCopy} onSubmit={onSubmit} />);

  fireEvent.changeText(screen.getByPlaceholderText('例如：林杉'), '林杉');
  fireEvent.press(screen.getByRole('button', { name: '选择默认关系' }));
  fireEvent.press(screen.getByText('家人'));
  fireEvent.changeText(
    screen.getByPlaceholderText('电话、邮箱或其他方式'),
    '13800000000'
  );
  fireEvent.press(screen.getByText('增加联系方式'));
  fireEvent.press(screen.getAllByRole('button', { name: '电话' })[1]);
  fireEvent.press(screen.getByRole('button', { name: '邮箱' }));
  fireEvent.changeText(
    screen.getAllByPlaceholderText('电话、邮箱或其他方式')[1],
    'lin@example.com'
  );
  fireEvent.press(screen.getByRole('button', { name: '保存' }));

  expect(onSubmit).toHaveBeenCalledWith({
    displayName: '林杉',
    relationship: '家人',
    contactMethod: 'phone:13800000000',
    contactMethods: [
      { type: 'phone', value: '13800000000' },
      { type: 'email', value: 'lin@example.com' }
    ],
    notes: ''
  });
});

test('helper form preloads edit values', () => {
  const onSubmit = jest.fn<void, [IHelperFormValues]>();

  render(
    <HelperFormScreen
      copy={formCopy}
      initialValues={{
        displayName: '旧姓名',
        relationship: '朋友',
        contactMethod: 'old@example.com',
        notes: '旧说明'
      }}
      onSubmit={onSubmit}
    />
  );

  fireEvent.changeText(screen.getByDisplayValue('旧姓名'), '新姓名');
  fireEvent.press(screen.getByRole('button', { name: '保存' }));

  expect(onSubmit).toHaveBeenCalledWith({
    displayName: '新姓名',
    relationship: '朋友',
    contactMethod: 'email:old@example.com',
    contactMethods: [
      {
        type: 'email',
        value: 'old@example.com'
      }
    ],
    notes: '旧说明'
  });
});

test('helpers route loads active helpers and opens the create flow', async () => {
  await saveTrustDataSnapshot({
    ...createDefaultTrustDataSnapshot(),
    helpers: [
      {
        id: 'helper-active',
        displayName: '林杉',
        relationship: '朋友',
        contactMethod: 'phone:13800000000',
        notes: '优先联系',
        status: 'active',
        createdAt: '2026-06-05T08:00:00.000Z',
        updatedAt: '2026-06-05T08:00:00.000Z'
      },
      {
        id: 'helper-archived',
        displayName: '旧联系人',
        relationship: '同事',
        contactMethod: 'old@example.com',
        notes: '不再使用',
        status: 'archived',
        createdAt: '2026-06-04T08:00:00.000Z',
        updatedAt: '2026-06-04T08:00:00.000Z'
      }
    ]
  });

  render(<HelpersRoute />);

  expect(await screen.findByText('林杉')).toBeTruthy();
  expect(screen.queryByText('旧联系人')).toBeNull();
  expect(screen.getByRole('button', { name: '返回' })).toBeTruthy();

  fireEvent.press(screen.getByRole('button', { name: '新增联系人' }));

  expect(router.push).toHaveBeenCalledWith('/helpers/new');
});

test('new helper route persists a local helper and returns to helper list', async () => {
  render(<NewHelperRoute />);

  expect(screen.getByRole('button', { name: '返回' })).toBeTruthy();

  fireEvent.changeText(screen.getByPlaceholderText('例如：林杉'), '林杉');
  fireEvent.changeText(screen.getByPlaceholderText('例如：朋友、家人'), '朋友');
  fireEvent.changeText(
    screen.getByPlaceholderText('电话、邮箱或其他方式'),
    'phone:13800000000'
  );
  fireEvent.changeText(
    screen.getByPlaceholderText('希望 TA 如何协助'),
    '优先联系'
  );
  fireEvent.press(screen.getByRole('button', { name: '保存' }));

  await waitFor(async () => {
    const currentSnapshot = await loadTrustDataSnapshot();

    expect(currentSnapshot.helpers).toHaveLength(1);
  });

  const stored = await loadTrustDataSnapshot();
  expect(stored.helpers[0]).toMatchObject({
    displayName: '林杉',
    relationship: '朋友',
    contactMethod: 'phone:13800000000',
    contactMethods: [
      {
        type: 'phone',
        value: '13800000000'
      }
    ],
    notes: '优先联系',
    status: 'active'
  });
  expect(router.replace).toHaveBeenCalledWith('/helpers');
});

test('new helper route can return to the new item form when requested', async () => {
  mockSearchParams = { returnTo: '/items/new' };

  render(<NewHelperRoute />);

  fireEvent.changeText(screen.getByPlaceholderText('例如：林杉'), '林杉');
  fireEvent.changeText(
    screen.getByPlaceholderText('电话、邮箱或其他方式'),
    '13800000000'
  );
  fireEvent.press(screen.getByRole('button', { name: '保存' }));

  await waitFor(async () => {
    const currentSnapshot = await loadTrustDataSnapshot();

    expect(currentSnapshot.helpers).toHaveLength(1);
  });

  expect(router.replace).toHaveBeenCalledWith('/items/new');
});

test('edit helper route preloads and updates an existing helper', async () => {
  mockSearchParams = { id: 'helper-active' };
  await saveTrustDataSnapshot({
    ...createDefaultTrustDataSnapshot(),
    helpers: [
      {
        id: 'helper-active',
        displayName: '旧姓名',
        relationship: '朋友',
        contactMethod: 'old@example.com',
        notes: '旧说明',
        status: 'active',
        createdAt: '2026-06-05T08:00:00.000Z',
        updatedAt: '2026-06-05T08:00:00.000Z'
      }
    ]
  });

  render(<EditHelperRoute />);

  expect(await screen.findByText('编辑联系人')).toBeTruthy();
  fireEvent.changeText(await screen.findByDisplayValue('旧姓名'), '新姓名');
  fireEvent.press(screen.getByRole('button', { name: '保存' }));

  await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/helpers'));
  const stored = await loadTrustDataSnapshot();
  expect(stored.helpers[0]).toMatchObject({
    id: 'helper-active',
    displayName: '新姓名',
    relationship: '朋友',
    contactMethod: 'email:old@example.com',
    contactMethods: [
      {
        type: 'email',
        value: 'old@example.com'
      }
    ],
    notes: '旧说明',
    createdAt: '2026-06-05T08:00:00.000Z'
  });
  expect(router.replace).toHaveBeenCalledWith('/helpers');
});

test('helpers route archives local helpers from the active list', async () => {
  await saveTrustDataSnapshot({
    ...createDefaultTrustDataSnapshot(),
    helpers: [
      {
        id: 'helper-active',
        displayName: '可删除协助人',
        relationship: '朋友',
        contactMethod: 'phone:13800000000',
        notes: '优先联系',
        status: 'active',
        createdAt: '2026-06-05T08:00:00.000Z',
        updatedAt: '2026-06-05T08:00:00.000Z'
      }
    ]
  });

  render(<HelpersRoute />);

  expect(await screen.findByText('可删除协助人')).toBeTruthy();
  fireEvent.press(screen.getByText('归档'));

  expect(await screen.findByText('还没有协助人')).toBeTruthy();
  const stored = await loadTrustDataSnapshot();
  expect(stored.helpers[0].status).toBe('archived');
});

test('concurrent changes do not erase a contact draft before an explicit reload', async () => {
  const helper = {
    ...activeHelpers[0],
    status: 'active' as const,
    createdAt: '',
    updatedAt: ''
  };
  mockSearchParams = { id: helper.id };
  await saveTrustDataSnapshot({
    ...createDefaultTrustDataSnapshot(),
    helpers: [helper]
  });
  render(<EditHelperRoute />);
  fireEvent.changeText(
    await screen.findByDisplayValue(helper.displayName),
    'Draft name'
  );
  await act(async () => {
    await changePlan(state => ({
      ...state,
      snapshot: {
        ...state.snapshot,
        helpers: [{ ...helper, displayName: 'Other editor' }]
      }
    }));
  });
  fireEvent.press(screen.getByRole('button', { name: '保存' }));
  await waitFor(() =>
    expect(useCommandFeedback.getState().message).toBe('stale')
  );
  expect(screen.getByDisplayValue('Draft name')).toBeTruthy();
  expect((await loadTrustDataSnapshot()).helpers[0].displayName).toBe(
    'Other editor'
  );
  fireEvent.press(screen.getByText('重新载入联系人'));
  expect(screen.getByDisplayValue('Other editor')).toBeTruthy();
});
test('new contacts return to the mounted item draft when it is on the navigation stack', async () => {
  (router.canGoBack as jest.Mock).mockReturnValue(true);
  mockSearchParams = { returnTo: '/items/new' };
  render(<NewHelperRoute />);
  fireEvent.changeText(
    screen.getByPlaceholderText('例如：林杉'),
    'Test helper'
  );
  fireEvent.changeText(
    screen.getByPlaceholderText('电话、邮箱或其他方式'),
    '111'
  );
  fireEvent.press(screen.getByRole('button', { name: '保存' }));
  await waitFor(() => expect(router.back).toHaveBeenCalledTimes(1));
  expect(router.replace).not.toHaveBeenCalled();
});

test('cancelling a directly opened contact form returns to the item', () => {
  mockSearchParams = { returnTo: '/items/draft' };
  render(<NewHelperRoute />);
  fireEvent.press(screen.getByRole('button', { name: '返回' }));
  expect(router.replace).toHaveBeenCalledWith('/items/draft');
});
