import {
  MAIN_TAB_ID,
  ROOT_SCREEN_FOR_TAB,
  getTabForTabRoot,
  type TabRootScreen,
} from './routes';

/** Minimal structural type so plain screen navigation props can be passed in. */
export interface AppNavigationLike {
  navigate: (name: string, params?: any) => void;
  goBack?: () => void;
  canGoBack?: () => boolean;
  getParent?: (id?: any) => any;
  getState?: () => {
    index?: number;
    routes?: { name?: string; state?: unknown }[];
  } | undefined;
}

/** Returns the parent tab navigator for a screen nested inside one of the tab stacks. */
export function getTabNavigator(navigation: AppNavigationLike): AppNavigationLike | null {
  return navigation.getParent?.(MAIN_TAB_ID) ?? null;
}

/** Current route name of the stack that owns this navigation prop. */
export function getCurrentRouteName(navigation: AppNavigationLike): string | undefined {
  const state = navigation.getState?.();
  if (!state || !Array.isArray(state.routes)) return undefined;
  return state.routes[state.index ?? state.routes.length - 1]?.name;
}

/**
 * Switch to one of the three main tabs and pop that tab's stack back to its
 * root screen, so tapping "Home", "Learn" or "Profile" always lands on the
 * expected dashboard instead of a stale detail screen.
 */
export function navigateToTabRoot(
  navigation: AppNavigationLike,
  rootScreen: TabRootScreen
): void {
  const tabRoute = getTabForTabRoot(rootScreen);
  if (!tabRoute) return;

  const tabNavigator = getTabNavigator(navigation);
  if (!tabNavigator) {
    // We're on a root-level screen (e.g. first-time onboarding): enter the tabs.
    navigation.navigate('Main', { screen: tabRoute });
    return;
  }

  tabNavigator.navigate(tabRoute, {
    screen: ROOT_SCREEN_FOR_TAB[tabRoute],
    pop: true,
  });
}

/** Switch tabs without popping their stacks, preserving scroll and filter state. */
export function switchToTab(
  navigation: AppNavigationLike,
  rootScreen: TabRootScreen
): void {
  const tabRoute = getTabForTabRoot(rootScreen);
  if (!tabRoute) return;
  const tabNavigator = getTabNavigator(navigation);
  if (!tabNavigator) {
    navigation.navigate('Main', { screen: tabRoute });
    return;
  }
  tabNavigator.navigate(tabRoute);
}

/**
 * Navigate to any screen by name. Tab root screens ("Home", "Learn", "Profile")
 * are routed through the tab navigator; all other screens are pushed onto the
 * stack of the tab the student is currently using.
 */
export function navigateTo(
  navigation: AppNavigationLike,
  screen: string,
  params?: Record<string, unknown>
): void {
  if (getTabForTabRoot(screen)) {
    navigateToTabRoot(navigation, screen as TabRootScreen);
    return;
  }
  navigation.navigate(screen, params);
}

/**
 * Go back if there is history; otherwise fall back to a sensible tab root so
 * back navigation always works (deep links, web refresh, cold starts).
 */
export function goBackOr(
  navigation: AppNavigationLike,
  fallback: TabRootScreen = 'Home'
): void {
  if (navigation.canGoBack?.() && typeof navigation.goBack === 'function') {
    navigation.goBack();
    return;
  }
  navigateToTabRoot(navigation, fallback);
}
