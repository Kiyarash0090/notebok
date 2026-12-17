import { createContext, useContext } from 'react';

const EditorKeyboardContext = createContext<boolean>(false);

export const EditorKeyboardProvider = EditorKeyboardContext.Provider;

export function useSuppressNativeKeyboard(): boolean {
  return useContext(EditorKeyboardContext);
}
