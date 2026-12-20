// The Sudoku board (SPEC §12.4–12.5). Drawn as 9 boxes of 9 cells so the thick box lines
// and thin cell lines come from gaps over two background colours.

import { memo, type ReactNode } from 'react';
import { sees } from '../engine';

export interface CellView {
  value: number; // 0 = empty
  given: boolean;
  hinted: boolean;
  wrong: boolean; // Standard: red number
  notes: number; // bitmask
  /** Gave-up screen only: 'revealed' = was empty, 'missed' = my number was wrong. */
  reveal?: 'revealed' | 'missed';
}

interface Props {
  cells: CellView[];
  selected: number | null;
  clashes?: Set<number>;
  highlightSame?: boolean;
  onSelect?: (i: number) => void;
  label?: string;
  /** Learn tab: extra classes for a cell / for one of its notes, and an overlay (lines) drawn on top. */
  cellClass?: (i: number) => string | undefined;
  noteClass?: (i: number, d: number) => string | undefined;
  overlay?: ReactNode;
}

const ORDER: number[] = [];
for (let b = 0; b < 9; b++)
  for (let k = 0; k < 9; k++) ORDER.push((Math.floor(b / 3) * 3 + Math.floor(k / 3)) * 9 + (b % 3) * 3 + (k % 3));

function BoardImpl({ cells, selected, clashes, highlightSame = true, onSelect, label, cellClass, noteClass, overlay }: Props) {
  const selValue = selected !== null ? cells[selected].value : 0;
  const boxes = [];
  for (let b = 0; b < 9; b++) {
    const inner = [];
    for (let k = 0; k < 9; k++) {
      const i = ORDER[b * 9 + k];
      const c = cells[i];
      const cls = ['cell'];
      if (c.given) cls.push('given');
      if (c.hinted) cls.push('hint');
      if (c.reveal) cls.push(c.reveal);
      if (selected !== null) {
        if (i === selected) cls.push('sel');
        else if (highlightSame && selValue && c.value === selValue) cls.push('same');
        else if (sees(i, selected)) cls.push('peer');
      }
      if (c.wrong) cls.push('wrong');
      if (clashes?.has(i) && i !== selected) cls.push('clash');
      const extra = cellClass?.(i);
      if (extra) cls.push(extra);
      inner.push(
        <div
          key={i}
          className={cls.join(' ')}
          role="gridcell"
          aria-label={`Row ${Math.floor(i / 9) + 1}, column ${(i % 9) + 1}${c.value ? `, ${c.value}` : ', empty'}`}
          aria-selected={i === selected}
          onPointerDown={
            onSelect
              ? (e) => {
                  e.preventDefault();
                  onSelect(i);
                }
              : undefined
          }
        >
          {c.value ? (
            <span className="n">{c.value}</span>
          ) : c.notes ? (
            <div className="notes">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <span key={n} className={c.notes & (1 << (n - 1)) ? [n === selValue ? 'hl' : '', noteClass?.(i, n) ?? ''].join(' ').trim() : ''}>
                  {c.notes & (1 << (n - 1)) ? n : ''}
                </span>
              ))}
            </div>
          ) : null}
        </div>,
      );
    }
    boxes.push(
      <div className="box" key={b}>
        {inner}
      </div>,
    );
  }
  return (
    <div className="board" role="grid" aria-label={label ?? 'Sudoku board'}>
      {boxes}
      {overlay}
    </div>
  );
}

export const Board = memo(BoardImpl);

