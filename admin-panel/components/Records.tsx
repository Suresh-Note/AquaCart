import { Fragment, useState, type ReactNode } from "react";
import { ChevronDown, PackageOpen, Search, SearchX } from "lucide-react";

export function Badge({ value }: { value: string }) {
  return <span className={"badge " + value}>{value}</span>;
}
export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="datum">
      <dt>{label}</dt>
      <dd>{children || "—"}</dd>
    </div>
  );
}

type Props<T> = {
  data: T[];
  headings: string[];
  cells: (row: T) => ReactNode[];
  details: (row: T) => ReactNode;
  expanded?: string;
  empty: string;
  filtered?: boolean;
};
export function Records<T extends { id: string }>({
  data,
  headings,
  cells,
  details,
  expanded,
  empty,
  filtered,
}: Props<T>) {
  const [open, setOpen] = useState(expanded);
  const [limit, setLimit] = useState(10);
  if (!data.length)
    return (
      <div className="blank">
        {filtered ? <SearchX /> : <PackageOpen />}
        <b>{filtered ? "No matching records" : empty}</b>
        <span>
          {filtered
            ? "Try another search or clear your filters."
            : "New records will appear here automatically."}
        </span>
      </div>
    );
  return (
    <>
      <table className="records">
        <thead>
          <tr>
            {headings.map((h) => (
              <th scope="col" key={h}>
                {h}
              </th>
            ))}
            <th aria-label="Details" />
          </tr>
        </thead>
        <tbody>
          {data.slice(0, limit).map((row) => {
            const selected = open === row.id;
            const toggle = () => setOpen(selected ? undefined : row.id);
            return (
              <Fragment key={row.id}>
                <tr
                  className={selected ? "entry selected" : "entry"}
                  onClick={toggle}
                >
                  {cells(row).map((cell, i) => (
                    <td data-label={headings[i]} key={headings[i]}>
                      {cell}
                    </td>
                  ))}
                  <td className="expand">
                    <button
                      className="icon"
                      aria-expanded={selected}
                      aria-label={"Details for " + row.id}
                    >
                      <ChevronDown size={18} />
                    </button>
                  </td>
                </tr>
                {selected && (
                  <tr>
                    <td className="expanded" colSpan={headings.length + 1}>
                      {details(row)}
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      {data.length > limit && (
        <button className="more" onClick={() => setLimit(limit + 10)}>
          Show more ({data.length - limit} remaining)
        </button>
      )}
    </>
  );
}
export function Filters({
  search,
  setSearch,
  filter,
  setFilter,
  options,
  placeholder,
  children,
}: {
  search: string;
  setSearch: (s: string) => void;
  filter: string;
  setFilter: (s: string) => void;
  options: readonly string[];
  placeholder: string;
  children?: ReactNode;
}) {
  return (
    <div className="filters">
      <label className="search">
        <Search size={17} />
        <input
          type="search"
          aria-label={placeholder}
          placeholder={placeholder}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      <select
        value={filter}
        aria-label="Filter by status"
        onChange={(e) => setFilter(e.target.value)}
      >
        <option value="">All statuses</option>
        {options.map((value) => (
          <option key={value} value={value}>
            {value[0].toUpperCase() + value.slice(1)}
          </option>
        ))}
      </select>
      {children}
    </div>
  );
}
