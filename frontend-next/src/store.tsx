import { createContext, useContext, useSyncExternalStore } from 'react';
import type { DataProvider } from './domain';
export const ProviderContext = createContext<DataProvider | null>(null);
export function useProvider() {
  const source = useContext(ProviderContext);
  if (!source) throw Error('A data provider must be injected at the application root');
  return source;
}
export function useData() {
  const source = useProvider();
  return {
    ...useSyncExternalStore(source.subscribe, source.getSnapshot),
    dispatch: source.dispatch,
  };
}
