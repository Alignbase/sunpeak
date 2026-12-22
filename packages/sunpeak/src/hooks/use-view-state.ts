import type { Dispatch, SetStateAction } from 'react';
import {
  useViewState as useSdkViewState,
  type UseViewStateOptions,
} from '@modelcontextprotocol/ext-apps/react';
import { useApp } from './use-app';

export type { UseViewStateOptions };

/**
 * React state that the host saves and restores the next time the View renders,
 * for example after a reload or in a reopened conversation.
 *
 * Works like `useState`. Changes are debounced, then saved with
 * `app.setViewState()`. When the host does not advertise the `viewState`
 * capability, nothing is saved and the hook behaves like plain `useState`.
 *
 * The host does not show this state to the model. Use `useAppState` or
 * `useUpdateModelContext` for state the model should see.
 *
 * Each save replaces everything saved for the View, so use one `useViewState`
 * per View and keep all saved state in one object. Include a version in the
 * state and check it, because an older version of your app may have saved it.
 *
 * @example
 * ```tsx
 * import { useViewState } from 'sunpeak';
 *
 * type Draft = { version: 1; text: string };
 * const EMPTY: Draft = { version: 1, text: '' };
 *
 * function Editor() {
 *   const [saved, setDraft] = useViewState<Draft>(EMPTY);
 *   const draft = saved.version === 1 ? saved : EMPTY;
 *
 *   return (
 *     <textarea
 *       value={draft.text}
 *       onChange={(e) => setDraft({ ...draft, text: e.target.value })}
 *     />
 *   );
 * }
 * ```
 *
 * @param initial - State to use until, and unless, saved state is found. Must be a JSON object.
 * @param options - `debounceMs` sets the wait before a save (default 500).
 */
export function useViewState<T extends Record<string, unknown>>(
  initial: T,
  options?: UseViewStateOptions
): [T, Dispatch<SetStateAction<T>>] {
  return useSdkViewState<T>(useApp(), initial, options);
}
