import { createContext, useContext } from 'react';
import type { TableProps } from '@tablemax/web-host';
import type { Action } from '../ui/view';
import type { Game, Sheet } from './catalogue';
import type { PaintingSort } from '../ui/sorting';

export interface Cabinet extends TableProps {
  game: Game;
  open: (screen: Sheet) => void;
  send: (action: Action) => void;
  legal: Action[];
  saving: boolean;
  order: PaintingSort;
  sort: (order: PaintingSort) => void;
}
export const Museum = createContext<Cabinet | null>(null);
export function useMuseum() {
  return useContext(Museum)!;
}
