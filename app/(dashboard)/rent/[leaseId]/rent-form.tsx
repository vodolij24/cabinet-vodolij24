"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { toast } from "react-hot-toast";

import { Button } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";

type LeaseForm = {
  id: number;
  sourceNo: number | null;
  landlordName: string;
  contactName: string;
  phone: string;
  tenantName: string;
  address: string;
  legalName: string;
  edrpou: string;
  contractDate: string;
  iban: string;
  rentAmount: string;
  utilitiesAmount: string;
  machineLabel: string;
};

const fields: { key: keyof LeaseForm; label: string; type?: string }[] = [
  { key: "landlordName", label: "Орендодавець" },
  { key: "contactName", label: "Контактна особа" },
  { key: "phone", label: "Телефон" },
  { key: "tenantName", label: "Орендар" },
  { key: "address", label: "Адреса" },
  { key: "legalName", label: "Юридична особа" },
  { key: "edrpou", label: "ЄДРПОУ" },
  { key: "contractDate", label: "Договір", type: "date" },
  { key: "iban", label: "IBAN" },
  { key: "rentAmount", label: "Орендна плата" },
  { key: "utilitiesAmount", label: "Комуналка" },
];

export function RentForm({ lease }: { lease: LeaseForm }) {
  const router = useRouter();
  const [form, setForm] = useState(lease);
  const [saving, setSaving] = useState(false);

  const onSave = async () => {
    try {
      setSaving(true);
      await axios.patch(`/api/rent/${lease.id}`, {
        landlordName: form.landlordName,
        contactName: form.contactName,
        phone: form.phone,
        tenantName: form.tenantName,
        address: form.address,
        legalName: form.legalName,
        edrpou: form.edrpou,
        contractDate: form.contractDate,
        iban: form.iban,
        rentAmount: form.rentAmount,
        utilitiesAmount: form.utilitiesAmount,
      });
      toast.success("Збережено");
      router.push("/rent");
      router.refresh();
    } catch {
      toast.error("Не вдалося зберегти");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Heading
        title={`Оренда · ${lease.address}`}
        description={
          lease.sourceNo
            ? `Рядок ${lease.sourceNo} з файлу орендодавців.`
            : "Заповніть дані оренди для цього автомата."
        }
      />
      <Separator />
      <p className="text-sm text-muted-foreground">
        Автомат: {lease.machineLabel || "не прив’язано"}
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        {fields.map((field) => (
          <label key={field.key} className="space-y-1 text-sm">
            <span className="text-muted-foreground">{field.label}</span>
            <Input
              type={field.type || "text"}
              value={String(form[field.key] ?? "")}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  [field.key]: event.target.value,
                }))
              }
            />
          </label>
        ))}
      </div>
      <div className="flex gap-2">
        <Button type="button" disabled={saving} onClick={onSave}>
          {saving ? "Збереження…" : "Зберегти"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push("/rent")}>
          До списку
        </Button>
      </div>
    </div>
  );
}
