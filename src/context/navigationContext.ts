import { createContext } from 'react';
import type { NavigateFunction } from 'react-router-dom';

type AppContextType = {
  navigate: NavigateFunction;
};

export const AppContext = createContext<AppContextType | undefined>(undefined);
