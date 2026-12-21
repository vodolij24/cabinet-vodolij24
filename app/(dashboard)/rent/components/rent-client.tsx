"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  accruedAmount,
  formatContractDate,
  formatMoney,
  type RentLeaseRow,
} from "@/lib/rent";

type SortKey =
  | "sourceNo"
  | "landlordName"
  | "tenantName"
  | "address"
  | "rentAmount"
  | "debt";

type GroupKey = "none" | "landlord" | "tenant";

function debtOf(row: RentLeaseRow) {
  const rent = accruedAmount(row.rentAmount, row.contractDate);
  const utilities = accruedAmount(row.utilitiesAmount, row.contractDate);
  if (rent == null && utilities == null) return null;
  return (rent ?? 0) + (utilities ?? 0);
}

function text(value: string | null | undefined) {
  return value?.trim() ? value : "—";
}

export function RentClient({ rows }: { rows: RentLeaseRow[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<GroupKey>("none");
  const [sortKey, setSortKey] = useState<SortKey>("sourceNo");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const next = rows.filter((row) => {
      if (!q) return true;
      return [
        row.landlordName,
        row.contactName,
        row.phone,
        row.tenantName,
        row.address,
        row.legalName,
        row.edrpou,
        row.iban,
        row.machineLabel,
        row.sourceNo == null ? "" : String(row.sourceNo),
        row.machineId == null ? "" : String(row.machineId),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });

    next.sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      if (sortKey === "sourceNo" || sortKey === "rentAmount" || sortKey === "debt") {
        const valueOf = (row: RentLeaseRow) => {
          if (sortKey === "debt") return debtOf(row) ?? -1;
          if (sortKey === "sourceNo") return row.sourceNo ?? Number.MAX_SAFE_INTEGER;
          return row.rentAmount ?? -1;
        };
        const diff = (valueOf(a) - valueOf(b)) * dir;
        if (diff !== 0) return diff;
        return ((a.machineId ?? 0) - (b.machineId ?? 0)) * dir;
      }
      return text(a[sortKey]).localeCompare(text(b[sortKey]), "uk") * dir;
    });
    return next;
  }, [rows, query, sortKey, sortDir]);

  const groups = useMemo(() => {
    if (group === "none") return [{ key: "all", title: "", rows: filtered }];
    const map = new Map<string, RentLeaseRow[]>();
    for (const row of filtered) {
      const key =
        group === "landlord"
          ? row.landlordName?.trim() || "Без орендодавця"
          : row.tenantName?.trim() || "Без власника";
      const list = map.get(key) ?? [];
      list.push(row);
      map.set(key, list);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0], "uk"))
      .map(([title, groupRows]) => ({ key: title, title, rows: groupRows }));
  }, [filtered, group]);

  const knownRent = rows.reduce((sum, row) => sum + (row.rentAmount ?? 0), 0);
  const knownDebt = rows.reduce((sum, row) => sum + (debtOf(row) ?? 0), 0);
  const linked = rows.filter((row) => row.machineId != null).length;

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDir("asc");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 text-sm">
        <span className="rounded-md border bg-muted/40 px-2.5 py-1">
          Точок: <span className="font-medium">{rows.length}</span>
        </span>
        <span className="rounded-md border bg-muted/40 px-2.5 py-1">
          Автомат знайдено: <span className="font-medium">{linked}</span>
        </span>
        <span className="rounded-md border bg-muted/40 px-2.5 py-1">
          Відома оренда / міс:{" "}
          <span className="font-medium">{formatMoney(knownRent)}</span>
        </span>
        <span className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-amber-950">
          Нараховано, оплат ще немає:{" "}
          <span className="font-medium">{formatMoney(knownDebt)}</span>
        </span>
      </div>

      <p className="text-sm text-muted-foreground">
        Борг зараз дорівнює нарахуванню з дати договору, бо оплати ще не
        заведені. Комуналка в файлі відсутня і лишається порожньою. Автомат
        прив’язаний лише коли адреса збіглася однозначно.
      </p>

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label className="text-sm text-muted-foreground">Пошук</label>
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Орендодавець, адреса, IBAN…"
            className="w-[260px]"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm text-muted-foreground">Групувати</label>
          <Select value={group} onValueChange={(value) => setGroup(value as GroupKey)}>
            <SelectTrigger className="w-[220px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Без групування</SelectItem>
              <SelectItem value="landlord">За орендодавцем</SelectItem>
              <SelectItem value="tenant">За власником</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <span className="pb-2 text-sm text-muted-foreground">
          Показано {filtered.length} з {rows.length}
        </span>
      </div>

      {groups.map((item) => {
        const groupRent = item.rows.reduce((sum, row) => sum + (row.rentAmount ?? 0), 0);
        const groupDebt = item.rows.reduce((sum, row) => sum + (debtOf(row) ?? 0), 0);
        return (
          <div key={item.key} className="space-y-2">
            {item.title ? (
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-base font-semibold">{item.title}</h3>
                <p className="text-sm text-muted-foreground">
                  {item.rows.length} · оренда {formatMoney(groupRent)} · борг{" "}
                  {formatMoney(groupDebt)}
                </p>
              </div>
            ) : null}
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full min-w-[1400px] text-sm">
                <thead className="bg-muted/40 text-left">
                  <tr>
                    <SortHead label="№" active={sortKey === "sourceNo"} dir={sortDir} onClick={() => toggleSort("sourceNo")} />
                    <SortHead label="Орендодавець" active={sortKey === "landlordName"} dir={sortDir} onClick={() => toggleSort("landlordName")} />
                    <th className="px-2 py-2 font-medium">Контакт</th>
                    <th className="px-2 py-2 font-medium">Телефон</th>
                    <SortHead label="Орендар" active={sortKey === "tenantName"} dir={sortDir} onClick={() => toggleSort("tenantName")} />
                    <SortHead label="Адреса" active={sortKey === "address"} dir={sortDir} onClick={() => toggleSort("address")} />
                    <th className="px-2 py-2 font-medium">Автомат</th>
                    <th className="px-2 py-2 font-medium">Юридична особа</th>
                    <th className="px-2 py-2 font-medium">ЄДРПОУ</th>
                    <th className="px-2 py-2 font-medium">Договір</th>
                    <th className="px-2 py-2 font-medium">IBAN</th>
                    <SortHead label="Оренда" active={sortKey === "rentAmount"} dir={sortDir} onClick={() => toggleSort("rentAmount")} />
                    <th className="px-2 py-2 font-medium">Комуналка</th>
                    <SortHead label="Борг" active={sortKey === "debt"} dir={sortDir} onClick={() => toggleSort("debt")} />
                    <th className="sticky right-0 bg-muted/40 px-2 py-2 font-medium"> </th>
                  </tr>
                </thead>
                <tbody>
                  {item.rows.map((row) => (
                    <tr
                      key={row.id}
                      className="cursor-pointer border-t hover:bg-muted/40"
                      onClick={() => router.push(`/rent/${row.id}`)}
                    >
                      <td className="px-2 py-2 tabular-nums">{row.sourceNo ?? "—"}</td>
                      <td className="px-2 py-2">{text(row.landlordName)}</td>
                      <td className="px-2 py-2">{text(row.contactName)}</td>
                      <td className="px-2 py-2 tabular-nums">{text(row.phone)}</td>
                      <td className="px-2 py-2">{text(row.tenantName)}</td>
                      <td className="px-2 py-2">{row.address}</td>
                      <td className="px-2 py-2">{row.machineLabel || "—"}</td>
                      <td className="px-2 py-2">{text(row.legalName)}</td>
                      <td className="px-2 py-2 tabular-nums">{text(row.edrpou)}</td>
                      <td className="px-2 py-2">{formatContractDate(row.contractDate)}</td>
                      <td className="px-2 py-2 font-mono text-xs">{text(row.iban)}</td>
                      <td className="px-2 py-2 tabular-nums">{formatMoney(row.rentAmount)}</td>
                      <td className="px-2 py-2 tabular-nums">{formatMoney(row.utilitiesAmount)}</td>
                      <td className="px-2 py-2 tabular-nums">{formatMoney(debtOf(row))}</td>
                      <td className="sticky right-0 bg-background px-1 py-1">
                        <div className="flex justify-end">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            title="Редагувати"
                            aria-label="Редагувати"
                            onClick={(event) => {
                              event.stopPropagation();
                              router.push(`/rent/${row.id}`);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function SortHead({
  label,
  active,
  dir,
  onClick,
}: {
  label: string;
  active: boolean;
  dir: "asc" | "desc";
  onClick: () => void;
}) {
  return (
    <th className="px-2 py-2 font-medium">
      <button type="button" className="hover:underline" onClick={onClick}>
        {label}
        {active ? (dir === "asc" ? " ↑" : " ↓") : ""}
      </button>
    </th>
  );
}
