import { useState } from 'react';

type SortOptions<Row, Column extends string> = {
  initialColumn: Column;
  ascendingColumn: Column;
  sortValue: (row: Row, column: Column) => string | number | null | undefined;
};

export function useTableSort<Row, Column extends string>(
  rows: readonly Row[],
  { initialColumn, ascendingColumn, sortValue }: SortOptions<Row, Column>,
) {
  const [column, setColumn] = useState(initialColumn);
  const [descending, setDescending] = useState(initialColumn !== ascendingColumn);
  const sorted = [...rows].sort((a, b) => {
    const left = sortValue(a, column);
    const right = sortValue(b, column);
    // Keep missing values last in either direction, distinct from a recorded zero.
    if (left == null || right == null) return Number(left == null) - Number(right == null);
    const difference =
      typeof left === 'string' && typeof right === 'string'
        ? left.localeCompare(right)
        : Number(left) - Number(right);
    return descending ? -difference : difference;
  });

  function sortBy(next: Column) {
    setDescending(next === column ? !descending : next !== ascendingColumn);
    setColumn(next);
  }

  return { column, descending, sorted, sortBy };
}
