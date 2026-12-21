import type { Meta, StoryObj } from "@storybook/react-vite";
import { Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import type { SortDescriptor } from "react-aria-components";
import { Button } from "../Atoms/Button.js";
import { AlertDialog } from "./AlertDialog.js";
import { Cell, Column, Row, Table, TableBody, TableHeader } from "./Table.js";
import { ToastRegion, toast } from "./Toast.js";

const meta: Meta<typeof Table> = {
  component: Table,
};

export default meta;
type Story = StoryObj<typeof Table>;

type Reg = { id: string; day: string; date: string; role: string; slot: string; name: string; email: string; memberId: string };

// Sample data, not real members.
const sample: Reg[] = [
  { id: "1", day: "2027-06-04", date: "Fri, Jun 4", role: "Booth greeter", slot: "10 am – 1 pm", name: "Jane Doe", email: "jane@example.com", memberId: "10421" },
  { id: "2", day: "2027-06-04", date: "Fri, Jun 4", role: "Demo assistant", slot: "1 – 4 pm", name: "Sam Rivera", email: "sam@example.com", memberId: "09876" },
  { id: "3", day: "2027-06-05", date: "Sat, Jun 5", role: "Booth greeter", slot: "10 am – 1 pm", name: "Lee Park", email: "lee@example.com", memberId: "11203" },
  { id: "4", day: "2027-06-06", date: "Sun, Jun 6", role: "Setup crew", slot: "8 – 10 am", name: "Ana Torres", email: "ana@example.com", memberId: "10077" },
];

/**
 * diw's admin registrations table: sortable by volunteer or role, with a
 * delete action per row that asks first. Scrolls sideways on phones.
 */
export const Registrations: Story = {
  render: function Render() {
    const [rows, setRows] = useState(sample);
    const [sort, setSort] = useState<SortDescriptor>({ column: "date", direction: "ascending" });
    const [deleting, setDeleting] = useState<Reg | null>(null);
    const sorted = useMemo(() => {
      const key = (sort.column === "date" ? "day" : sort.column) as keyof Reg;
      const out = [...rows].sort((a, b) => a[key].localeCompare(b[key]));
      return sort.direction === "descending" ? out.reverse() : out;
    }, [rows, sort]);
    return (
      <>
        <Table aria-label="Registrations" sortDescriptor={sort} onSortChange={setSort}>
          <TableHeader>
            <Column id="date" allowsSorting>Date</Column>
            <Column id="role" allowsSorting>Role</Column>
            <Column id="slot">Slot</Column>
            <Column id="name" isRowHeader allowsSorting>Volunteer</Column>
            <Column id="email">Email</Column>
            <Column id="memberId">Member ID</Column>
            <Column id="actions"><span className="sr-only">Actions</span></Column>
          </TableHeader>
          <TableBody items={sorted} renderEmptyState={() => <p className="p-6 text-center text-muted-foreground">No registrations yet.</p>}>
            {(reg) => (
              <Row id={reg.id}>
                <Cell className="whitespace-nowrap">{reg.date}</Cell>
                <Cell>{reg.role}</Cell>
                <Cell className="whitespace-nowrap">{reg.slot}</Cell>
                <Cell>{reg.name}</Cell>
                <Cell className="text-muted-foreground">{reg.email}</Cell>
                <Cell className="font-mono">{reg.memberId}</Cell>
                <Cell>
                  <Button variant="quiet" aria-label={`Delete ${reg.name}'s registration`} onPress={() => setDeleting(reg)}>
                    <Trash2 aria-hidden="true" className="size-4" />
                  </Button>
                </Cell>
              </Row>
            )}
          </TableBody>
        </Table>
        <AlertDialog
          isOpen={deleting !== null}
          onOpenChange={(open) => !open && setDeleting(null)}
          title="Delete this registration?"
          actionLabel="Delete"
          variant="destructive"
          onAction={() => {
            setRows((r) => r.filter((x) => x.id !== deleting?.id));
            toast.success("Registration deleted.");
          }}
        >
          {deleting?.name} won&apos;t be notified.
        </AlertDialog>
        <ToastRegion />
      </>
    );
  },
};

export const Empty: Story = {
  render: () => (
    <Table aria-label="Registrations">
      <TableHeader>
        <Column isRowHeader>Volunteer</Column>
        <Column>Role</Column>
      </TableHeader>
      <TableBody renderEmptyState={() => <p className="p-6 text-center text-muted-foreground">No registrations yet.</p>}>
        {[]}
      </TableBody>
    </Table>
  ),
};
