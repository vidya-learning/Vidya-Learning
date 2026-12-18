import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAIN_TABS,
  MAIN_TAB_ID,
  getMainTabMeta,
  getTabForTabRoot,
  isTabRootScreen,
  ROOT_SCREEN_FOR_TAB,
} from '../src/navigation/routes';
import {
  getCurrentRouteName,
  goBackOr,
  navigateTo,
  navigateToTabRoot,
  switchToTab,
  type AppNavigationLike,
} from '../src/navigation/navigateTo';

function makeNavigation(options: { canGoBack?: boolean; parent?: AppNavigationLike } = {}) {
  const calls: { navigate: unknown[][]; goBack: number } = { navigate: [], goBack: 0 };
  const navigation: AppNavigationLike = {
    navigate: (name: string, params?: Record<string, unknown>) => {
      calls.navigate.push(params === undefined ? [name] : [name, params]);
    },
    goBack: () => {
      calls.goBack += 1;
    },
    canGoBack: () => options.canGoBack ?? true,
    getParent: (id?: string) => (id === MAIN_TAB_ID ? options.parent : undefined),
    getState: () => ({ index: 1, routes: [{ name: 'Root' }, { name: 'ChapterDetails' }] }),
  };
  return { navigation, calls };
}

test('tab metadata maps each tab root to a unique bottom tab', () => {
  assert.equal(MAIN_TABS.length, 3);
  assert.deepEqual(
    MAIN_TABS.map((tab) => [tab.route, tab.root, tab.label]),
    [
      ['HomeTab', 'Home', 'Home'],
      ['LearnTab', 'Learn', 'Learn'],
      ['ProfileTab', 'Profile', 'Profile'],
    ]
  );
  assert.equal(getTabForTabRoot('Home'), 'HomeTab');
  assert.equal(getTabForTabRoot('Learn'), 'LearnTab');
  assert.equal(getTabForTabRoot('Profile'), 'ProfileTab');
  assert.equal(getTabForTabRoot('ChapterDetails'), undefined);
  assert.equal(isTabRootScreen('Learn'), true);
  assert.equal(isTabRootScreen('Bookmarks'), false);
  assert.equal(getMainTabMeta('ProfileTab')?.accessibilityLabel, 'Profile tab');
  assert.equal(ROOT_SCREEN_FOR_TAB.LearnTab, 'Learn');
});

test('navigateToTabRoot navigates the parent tabs with a pop to the tab root', () => {
  const parentCalls: unknown[][] = [];
  const parent: AppNavigationLike = {
    navigate: (name, params) => parentCalls.push([name, params]),
  };
  const { navigation, calls } = makeNavigation({ parent });

  navigateToTabRoot(navigation, 'Learn');

  assert.deepEqual(parentCalls, [['LearnTab', { screen: 'Learn', pop: true }]]);
  assert.deepEqual(calls.navigate, []);
});

test('navigateToTabRoot enters Main when no tab navigator exists (root-level screen)', () => {
  const { navigation, calls } = makeNavigation();
  navigateToTabRoot(navigation, 'Profile');
  assert.deepEqual(calls.navigate, [['Main', { screen: 'ProfileTab' }]]);
});

test('switchToTab preserves the selected tab stack without popping it', () => {
  const parentCalls: unknown[][] = [];
  const parent: AppNavigationLike = {
    navigate: (name, params) => parentCalls.push([name, params]),
  };
  const { navigation } = makeNavigation({ parent });

  switchToTab(navigation, 'Learn');

  assert.deepEqual(parentCalls, [['LearnTab', undefined]]);
});

test('navigateTo routes tab roots through tabs and pushes other screens', () => {
  const parentCalls: unknown[][] = [];
  const parent: AppNavigationLike = {
    navigate: (name, params) => parentCalls.push([name, params]),
  };
  const { navigation, calls } = makeNavigation({ parent });

  navigateTo(navigation, 'Home');
  navigateTo(navigation, 'ChapterDetails', { chapterId: 'c1' });
  navigateTo(navigation, 'Notifications');

  assert.deepEqual(parentCalls, [['HomeTab', { screen: 'Home', pop: true }]]);
  assert.deepEqual(calls.navigate, [
    ['ChapterDetails', { chapterId: 'c1' }],
    ['Notifications'],
  ]);
});

test('goBackOr prefers history and falls back to the requested tab root', () => {
  const parentCalls: unknown[][] = [];
  const parent: AppNavigationLike = {
    navigate: (name, params) => parentCalls.push([name, params]),
  };

  const withHistory = makeNavigation({ parent, canGoBack: true });
  goBackOr(withHistory.navigation, 'Home');
  assert.equal(withHistory.calls.goBack, 1);
  assert.deepEqual(parentCalls, []);

  const withoutHistory = makeNavigation({ parent, canGoBack: false });
  goBackOr(withoutHistory.navigation, 'Learn');
  assert.equal(withoutHistory.calls.goBack, 0);
  assert.deepEqual(parentCalls, [['LearnTab', { screen: 'Learn', pop: true }]]);
});

test('getCurrentRouteName reads the active stack route', () => {
  const { navigation } = makeNavigation();
  assert.equal(getCurrentRouteName(navigation), 'ChapterDetails');
});
