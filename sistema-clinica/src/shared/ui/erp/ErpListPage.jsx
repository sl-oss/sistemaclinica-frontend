import ErpListToolbar from "./ErpListToolbar";
import ErpDataTable from "./ErpDataTable";

export default function ErpListPage({ toolbar, table, children }) {
  return (
    <div className="space-y-3">
      <ErpListToolbar {...toolbar}>{children}</ErpListToolbar>
      <ErpDataTable {...table} />
    </div>
  );
}
