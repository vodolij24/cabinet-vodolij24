import { NextResponse } from "next/server";

import prismadb from "@/lib/prismadb";
import { assertApprovedAccess } from "@/lib/cabinet-access";

function accessErrorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message === "UNAUTHORIZED") {
    return new NextResponse("Unauthenticated", { status: 401 });
  }
  if (message === "FORBIDDEN") {
    return new NextResponse("Forbidden", { status: 403 });
  }
  return null;
}

function emptyToNull(value: unknown) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function parseAmount(value: unknown): number | null | "invalid" {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") {
    if (!Number.isInteger(value) || value < 0) return "invalid";
    return value;
  }
  if (typeof value !== "string") return "invalid";
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^\d+$/.test(trimmed)) return "invalid";
  return parseInt(trimmed, 10);
}

function parseDate(value: unknown): Date | null | "invalid" {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return "invalid";
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return "invalid";
  return date;
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ leaseId: string }> }
) {
  try {
    await assertApprovedAccess();
    const { leaseId } = await params;
    const id = Number(leaseId);
    if (!Number.isFinite(id) || id <= 0) {
      return new NextResponse("Lease id is required", { status: 400 });
    }

    const body = await req.json();
    const address = emptyToNull(body.address);
    if (!address) {
      return new NextResponse("Адреса обовʼязкова", { status: 400 });
    }

    const rentAmount = parseAmount(body.rentAmount);
    const utilitiesAmount = parseAmount(body.utilitiesAmount);
    if (rentAmount === "invalid" || utilitiesAmount === "invalid") {
      return new NextResponse("Сума має бути цілим числом", { status: 400 });
    }

    const contractDate = parseDate(body.contractDate);
    if (contractDate === "invalid") {
      return new NextResponse("Некоректна дата договору", { status: 400 });
    }

    const edrpou = emptyToNull(body.edrpou);
    if (edrpou && !/^\d{8}$/.test(edrpou)) {
      return new NextResponse("ЄДРПОУ має містити 8 цифр", { status: 400 });
    }

    const updated = await prismadb.rentLease.update({
      where: { id },
      data: {
        landlordName: emptyToNull(body.landlordName),
        contactName: emptyToNull(body.contactName),
        phone: emptyToNull(body.phone),
        tenantName: emptyToNull(body.tenantName),
        address,
        legalName: emptyToNull(body.legalName),
        edrpou,
        contractDate,
        iban: emptyToNull(body.iban),
        rentAmount,
        utilitiesAmount,
      },
      select: { id: true },
    });

    return NextResponse.json(updated);
  } catch (error) {
    const denied = accessErrorResponse(error);
    if (denied) return denied;
    console.log("[RENT_PATCH]", error);
    return new NextResponse("Internal error", { status: 500 });
  }
}
