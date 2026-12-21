import prismadb from "@/lib/prismadb";

const SERVICE_LOCATIONS = new Set(["0_soliton_net", "0_cards"]);

function isServiceMachine(location: string) {
  return SERVICE_LOCATIONS.has(location.trim().toLowerCase());
}

/** Додає порожній рядок оренди кожному автомату, якого ще немає в розділі. */
export async function ensureRentLeasesForMachines() {
  const [machines, linked] = await Promise.all([
    prismadb.vending_machines.findMany({
      select: { id: true, location: true },
      orderBy: { id: "asc" },
    }),
    prismadb.rentLease.findMany({
      where: { machineId: { not: null } },
      select: { machineId: true },
    }),
  ]);

  const linkedIds = new Set(
    linked.map((row) => row.machineId).filter((id): id is number => id != null)
  );

  const missing = machines.filter(
    (machine) =>
      !linkedIds.has(machine.id) && !isServiceMachine(machine.location)
  );
  if (missing.length === 0) return 0;

  await prismadb.rentLease.createMany({
    data: missing.map((machine) => ({
      address: machine.location,
      machineId: machine.id,
    })),
  });

  return missing.length;
}
