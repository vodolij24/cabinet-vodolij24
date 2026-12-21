import { notFound } from "next/navigation";

import prismadb from "@/lib/prismadb";
import { requireApprovedAccess } from "@/lib/cabinet-access";

import { RentForm } from "./rent-form";

export const dynamic = "force-dynamic";

export default async function RentLeasePage({
  params,
}: {
  params: Promise<{ leaseId: string }>;
}) {
  await requireApprovedAccess();
  const { leaseId } = await params;
  const id = Number(leaseId);
  if (!Number.isFinite(id)) notFound();

  const lease = await prismadb.rentLease.findUnique({
    where: { id },
    include: { machine: { select: { id: true, location: true } } },
  });
  if (!lease) notFound();

  return (
    <div className="flex-col">
      <div className="flex-1 space-y-4 p-8 pt-6">
        <RentForm
          lease={{
            id: lease.id,
            sourceNo: lease.sourceNo,
            landlordName: lease.landlordName ?? "",
            contactName: lease.contactName ?? "",
            phone: lease.phone ?? "",
            tenantName: lease.tenantName ?? "",
            address: lease.address,
            legalName: lease.legalName ?? "",
            edrpou: lease.edrpou ?? "",
            contractDate: lease.contractDate
              ? lease.contractDate.toISOString().slice(0, 10)
              : "",
            iban: lease.iban ?? "",
            rentAmount: lease.rentAmount == null ? "" : String(lease.rentAmount),
            utilitiesAmount:
              lease.utilitiesAmount == null ? "" : String(lease.utilitiesAmount),
            machineLabel: lease.machine
              ? `№${lease.machine.id} · ${lease.machine.location}`
              : "",
          }}
        />
      </div>
    </div>
  );
}
