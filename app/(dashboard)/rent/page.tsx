import { Heading } from "@/components/ui/heading";
import { Separator } from "@/components/ui/separator";
import prismadb from "@/lib/prismadb";
import { requireApprovedAccess } from "@/lib/cabinet-access";
import type { RentLeaseRow } from "@/lib/rent";
import { ensureRentLeasesForMachines } from "@/lib/rent-sync";

import { RentClient } from "./components/rent-client";

export const dynamic = "force-dynamic";

function dateKey(value: Date | null) {
  if (!value) return null;
  return value.toISOString().slice(0, 10);
}

export default async function RentPage() {
  await requireApprovedAccess();
  await ensureRentLeasesForMachines();

  const leases = await prismadb.rentLease.findMany({
    orderBy: { sourceNo: "asc" },
    include: {
      machine: { select: { id: true, location: true } },
    },
  });

  const rows: RentLeaseRow[] = leases.map((lease) => ({
    id: lease.id,
    sourceNo: lease.sourceNo,
    landlordName: lease.landlordName,
    contactName: lease.contactName,
    phone: lease.phone,
    tenantName: lease.tenantName,
    address: lease.address,
    legalName: lease.legalName,
    edrpou: lease.edrpou,
    contractDate: dateKey(lease.contractDate),
    iban: lease.iban,
    rentAmount: lease.rentAmount,
    utilitiesAmount: lease.utilitiesAmount,
    machineId: lease.machineId,
    machineLabel: lease.machine
      ? `№${lease.machine.id} · ${lease.machine.location}`
      : null,
  }));

  return (
    <div className="flex-col">
      <div className="flex-1 space-y-4 p-8 pt-6">
        <Heading
          title="Оренда"
          description="Усі автомати мережі. Дані з файлу вже підставлені, решту можна заповнити в картці."
        />
        <Separator />
        <RentClient rows={rows} />
      </div>
    </div>
  );
}
