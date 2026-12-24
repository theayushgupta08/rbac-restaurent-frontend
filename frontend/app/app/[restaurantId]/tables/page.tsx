"use client";

import { Copy, Printer } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";
import { BrandMark } from "@/components/brand";
import { QrCode } from "@/components/qr-code";
import { useToast } from "@/components/toast";
import { ActionButton, Badge, Button, Dialog, Field, Input, LoadError, Loading, PageHeader } from "@/components/ui";
import { useWorkspace } from "@/components/workspace";
import { api } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { plural } from "@/lib/format";
import type { TableQr } from "@/lib/types";

export default function TablesPage() {
  const { root, restaurant } = useWorkspace();
  const { data, error, mutate } = useSWR(`${root}/tables`, api.get<TableQr[]>);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const toast = useToast();

  if (error && !data) return <LoadError error={error} retry={() => void mutate()} />;
  if (!data) return <Loading label="Loading tables" />;
  const selected = data.find((table) => table.id === selectedId);
  const printable = data.filter((table) => table.isActive && table.qrUrl);
  const act = (work: () => Promise<unknown>, done?: string) =>
    toast.run(async () => {
      await work();
      await mutate();
    }, done);

  return (
    <>
      <PageHeader title="Tables">
        {data.length > 0 && (
          <>
            <Button variant="secondary" onClick={() => setAdding(true)}>Add tables</Button>
            <Button onClick={() => window.print()} disabled={!printable.length}>
              <Printer className="size-5" /> Print {plural(printable.length, "code")}
            </Button>
          </>
        )}
      </PageHeader>

      {!data.length ? (
        <section className="max-w-lg rounded-xl border border-line bg-paper p-6">
          <h2 className="text-xl font-bold">How many tables do you have?</h2>
          <p className="mt-1 mb-5 text-muted">Each one gets its own code. You can rename them and add more later.</p>
          <AddTables act={act} />
        </section>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5 print:hidden">
          {data.map((table) => (
            <li key={table.id}>
              <button
                type="button"
                onClick={() => setSelectedId(table.id)}
                className="w-full rounded-xl border border-line bg-paper p-4 text-left hover:border-brand-mid"
              >
                <span className="flex items-center justify-between gap-2 text-lg font-bold">
                  {table.name}
                  {!table.isActive && <Badge>Off</Badge>}
                </span>
                {table.qrUrl ? (
                  <QrCode value={table.qrUrl} label={`Code for ${table.name}`} className={`mt-2 w-full ${table.isActive ? "" : "opacity-25"}`} />
                ) : (
                  <span className="mt-2 grid aspect-square place-items-center text-center text-muted">Printed earlier. Open to replace the code.</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Four cards to a page, with cut lines */}
      <div className="hidden print:grid print:grid-cols-2">
        {printable.map((table) => (
          <div key={table.id} className="flex h-[124mm] break-inside-avoid flex-col items-center justify-center border border-dashed border-[#bbb] p-6 text-center">
            <p className="display text-3xl">{restaurant.name}</p>
            <QrCode value={table.qrUrl!} label="" className="my-3 w-[62mm]" />
            <p className="display max-w-[70mm] text-2xl text-balance">Scan to see the menu and order</p>
            <p className="mt-1 text-lg">{table.name}</p>
            <p className="mt-3 flex items-center gap-1.5 text-sm text-muted"><BrandMark className="size-4" /> {BRAND.name}</p>
          </div>
        ))}
      </div>

      {adding && (
        <Dialog title="Add tables" onClose={() => setAdding(false)}>
          <AddTables act={act} onDone={() => setAdding(false)} />
        </Dialog>
      )}
      {selected && <TableDialog table={selected} act={act} onClose={() => setSelectedId(null)} />}
    </>
  );
}

type Act = (work: () => Promise<unknown>, done?: string) => Promise<boolean>;

function AddTables({ act, onDone }: { act: Act; onDone?: () => void }) {
  const { root } = useWorkspace();
  return (
    <div className="space-y-5">
      <form
        className="flex items-end gap-2"
        onSubmit={async (event) => {
          event.preventDefault();
          const count = Number(new FormData(event.currentTarget).get("count"));
          if (await act(() => api.post(`${root}/tables/bulk`, { count }), `${plural(count, "table")} added`)) onDone?.();
        }}
      >
        <Field label="Number of tables" className="flex-1">
          <Input name="count" type="number" required min="1" max="60" defaultValue="10" />
        </Field>
        <Button type="submit">Add tables</Button>
      </form>
      <form
        className="flex items-end gap-2 border-t border-line pt-5"
        onSubmit={async (event) => {
          event.preventDefault();
          const name = String(new FormData(event.currentTarget).get("name"));
          if (await act(() => api.post(`${root}/tables`, { name }), `${name} added`)) onDone?.();
        }}
      >
        <Field label="Or one with its own name" className="flex-1">
          <Input name="name" required maxLength={40} placeholder="Terrace 1" />
        </Field>
        <Button type="submit" variant="secondary">Add</Button>
      </form>
    </div>
  );
}

function TableDialog({ table, act, onClose }: { table: TableQr; act: Act; onClose: () => void }) {
  const { root } = useWorkspace();
  const [replacing, setReplacing] = useState(false);
  const toast = useToast();
  const path = `${root}/tables/${table.id}`;
  return (
    <Dialog title={table.name} onClose={onClose}>
      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void act(() => api.patch(path, { name: new FormData(event.currentTarget).get("name") }), "Table renamed");
        }}
      >
        <Field label="Name" className="flex-1"><Input name="name" required maxLength={40} defaultValue={table.name} /></Field>
        <Button type="submit" variant="secondary">Rename</Button>
      </form>
      {table.qrUrl && (
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <QrCode value={table.qrUrl} label={`Code for ${table.name}`} className="w-40 rounded-lg border border-line" />
          <div className="grid gap-2">
            <a href={table.qrUrl} target="_blank" rel="noreferrer" className="font-semibold text-brand underline">See what guests see</a>
            <Button variant="secondary" onClick={() => void toast.run(() => navigator.clipboard.writeText(table.qrUrl!), "Link copied")}>
              <Copy className="size-4" /> Copy link
            </Button>
          </div>
        </div>
      )}
      <div className="mt-6 space-y-3 border-t border-line pt-5">
        {replacing ? (
          <div className="rounded-lg bg-turmeric-wash p-4">
            <p className="font-semibold">The code on this table stops working right away. Print the new one before guests sit down.</p>
            <div className="mt-3 flex gap-2">
              <ActionButton action={async () => { if (await act(() => api.post(`${path}/rotate-qr`), "New code ready to print")) setReplacing(false); }}>Replace code</ActionButton>
              <Button variant="ghost" onClick={() => setReplacing(false)}>Keep current code</Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setReplacing(true)}>Replace code</Button>
            <ActionButton
              variant={table.isActive ? "danger" : "secondary"}
              action={() => act(() => api.patch(path, { isActive: !table.isActive }), table.isActive ? "Table turned off" : "Table turned on")}
            >
              {table.isActive ? "Turn table off" : "Turn table on"}
            </ActionButton>
          </div>
        )}
      </div>
    </Dialog>
  );
}
