import { useSyncExternalStore } from 'react';
import { create } from 'zustand';

/** What is open around the pages. */
export const useShell = create<{
  settingsOpen: boolean;
  /** The panel at the right edge of a phone held sideways, during a match. */
  panelOpen: boolean;
}>()(() => ({ settingsOpen: false, panelOpen: false }));

/** A phone held sideways. The same condition is in styles.css. */
const sideways = matchMedia(
  '(orientation: landscape) and (pointer: coarse) and (height <= 32rem) and (min-aspect-ratio: 3/2)',
);

const subscribe = (listener: () => void) => {
  sideways.addEventListener('change', listener);
  return () => {
    sideways.removeEventListener('change', listener);
  };
};

/** Whether the board of a match takes the whole screen. */
export const useIsSideways = (): boolean => useSyncExternalStore(subscribe, () => sideways.matches);

/** Whether everything beside the board is out of sight. */
export function useIsPanelHidden(): boolean {
  const { panelOpen } = useShell();
  return useIsSideways() && !panelOpen;
}

const subscribeFullScreen = (listener: () => void) => {
  document.addEventListener('fullscreenchange', listener);
  return () => {
    document.removeEventListener('fullscreenchange', listener);
  };
};

export const useIsFullScreen = (): boolean =>
  useSyncExternalStore(subscribeFullScreen, () => document.fullscreenElement !== null);
