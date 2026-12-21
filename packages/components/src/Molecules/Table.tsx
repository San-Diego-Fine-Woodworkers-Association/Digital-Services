import {
  Cell as RACCell,
  type CellProps as RACCellProps,
  Column as RACColumn,
  type ColumnProps as RACColumnProps,
  Row as RACRow,
  type RowProps as RACRowProps,
  Table as RACTable,
  TableBody as RACTableBody,
  type TableBodyProps as RACTableBodyProps,
  TableHeader as RACTableHeader,
  type TableHeaderProps as RACTableHeaderProps,
  type TableProps as RACTableProps,
} from "react-aria-components";
import { twMerge } from "tailwind-merge";
import { composeTailwindRenderProps } from "../utils/composeTailwindRenderProps.js";

export interface TableProps extends RACTableProps {
  /** Classes for the scrolling wrapper (the table scrolls sideways on narrow screens). */
  wrapperClassName?: string;
}

/**
 * A data table with keyboard navigation (arrow keys move between cells)
 * and optional sorting (`sortDescriptor` + `onSortChange`, `allowsSorting`
 * on a Column). Needs an `aria-label` or `aria-labelledby`. Wide tables
 * scroll sideways inside a bordered box rather than squashing. Replaces
 * @sdfwa/ui's Table/TableHeader/TableHead/TableBody/TableRow/TableCell.
 *
 * `<Table aria-label="Registrations"><TableHeader><Column isRowHeader>Name
 * </Column>…</TableHeader><TableBody>{rows.map(r => <Row id={r.id}><Cell>…
 * </Cell></Row>)}</TableBody></Table>`
 */
export function Table({ wrapperClassName, ...props }: TableProps) {
  return (
    <div
      className={twMerge(
        // relative: anchors absolutely positioned content (e.g. an sr-only
        // header label) inside the scroll box. Without it that content
        // escapes, widens the page and makes phones zoom out.
        "relative w-full overflow-x-auto rounded-md border border-border",
        wrapperClassName,
      )}
    >
      <RACTable
        {...props}
        className={composeTailwindRenderProps(
          props.className,
          "w-full border-collapse text-sm",
        )}
      />
    </div>
  );
}

export function TableHeader<T extends object>(props: RACTableHeaderProps<T>) {
  return (
    <RACTableHeader
      {...props}
      className={twMerge("border-border border-b bg-muted/50", props.className as string)}
    />
  );
}

export interface ColumnProps extends RACColumnProps {}

/**
 * A header cell. Mark the column that names each row `isRowHeader` (screen
 * readers announce it with each cell). `allowsSorting` adds a sort toggle.
 */
export function Column({ children, ...props }: ColumnProps) {
  return (
    <RACColumn
      {...props}
      className={composeTailwindRenderProps(
        props.className,
        "h-10 whitespace-nowrap px-3 text-start font-medium text-muted-foreground outline-none " +
          "data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring data-[focus-visible]:ring-inset " +
          "data-[allows-sorting]:cursor-default data-[hovered]:data-[allows-sorting]:text-foreground",
      )}
    >
      {(renderProps) => (
        <span className="inline-flex items-center gap-1">
          {typeof children === "function" ? children(renderProps) : children}
          {renderProps.allowsSorting && (
            <span aria-hidden="true" className="text-xs">
              {renderProps.sortDirection === "ascending"
                ? "▲"
                : renderProps.sortDirection === "descending"
                  ? "▼"
                  : ""}
            </span>
          )}
        </span>
      )}
    </RACColumn>
  );
}

export function TableBody<T extends object>(props: RACTableBodyProps<T>) {
  return <RACTableBody {...props} />;
}

export function Row<T extends object>(props: RACRowProps<T>) {
  return (
    <RACRow
      {...props}
      className={composeTailwindRenderProps(
        props.className,
        "border-border border-b outline-none last:border-b-0 " +
          "data-[hovered]:bg-muted/40 data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring data-[focus-visible]:ring-inset",
      )}
    />
  );
}

export function Cell(props: RACCellProps) {
  return (
    <RACCell
      {...props}
      className={composeTailwindRenderProps(
        props.className,
        "px-3 py-2.5 align-middle outline-none data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring data-[focus-visible]:ring-inset",
      )}
    />
  );
}
