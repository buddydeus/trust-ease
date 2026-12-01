import { router, type Href } from 'expo-router';

export const returnFromPlanScreen = (fallback: Href): void => {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
};
