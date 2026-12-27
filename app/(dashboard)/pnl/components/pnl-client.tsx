"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { toast } from "react-hot-toast";
import { ChevronDown, ChevronRight, RefreshCw } from "lucide-react";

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
  PNL_TECHDIR_BONUS_RATE,
  terebenetsVisible,
} from "@/lib/pnl-constants";
import type {
  PnlBnCosts,
  PnlKmitKasaCosts,
  PnlKozakBnCosts,
  PnlPage,
  PnlPozdnyakovaBnCosts,
  PnlTerebenetsKasaCosts,
} from "@/lib/pnl-types";
import type {
  PaymentCalendarPnlTotals,
  PaymentPnlTarget,
} from "@/lib/payment-requests-shared";

function money(n: number) {
  return `${n.toLocaleString("uk-UA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} грн`;
}

function Line({
  label,
  value,
  hint,
}: {
  label: string;
  value: number;
  hint?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5">
      <div>
        <p className="text-sm">{label}</p>
        {hint ? (
          <p className="text-xs text-muted-foreground">{hint}</p>
        ) : null}
      </div>
      <p className="shrink-0 tabular-nums text-sm font-medium">{money(value)}</p>
    </div>
  );
}

function moneyInputText(value: number) {
  if (!Number.isFinite(value) || value === 0) return "";
  return String(value);
}

function MoneyField({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  disabled: boolean;
  onChange: (v: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft !== null ? draft : moneyInputText(value);

  return (
    <div className="space-y-1">
      <label className="text-sm text-muted-foreground">{label}</label>
      <Input
        type="text"
        inputMode="decimal"
        value={shown}
        disabled={disabled}
        placeholder="0"
        onFocus={() => {
          setDraft(moneyInputText(value));
        }}
        onChange={(e) => {
          const next = e.target.value.replace(",", ".").replace(/\s/g, "");
          if (next !== "" && !/^\d*\.?\d*$/.test(next)) return;
          setDraft(next);
          onChange(next === "" ? "0" : next);
        }}
        onBlur={() => {
          onChange(draft === null || draft.trim() === "" ? "0" : draft);
          setDraft(null);
        }}
      />
    </div>
  );
}

function num(v: string | number) {
  const n =
    typeof v === "number"
      ? v
      : parseFloat(String(v).replace(",", ".").replace(/\s/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0;
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

type BalLine = {
  label: string;
  amount: number;
  hint?: string;
  indent?: boolean;
  skipSum?: boolean;
};

function calendarBalLines(
  pc: PaymentCalendarPnlTotals,
  target: PaymentPnlTarget
): BalLine[] {
  return pc.lines
    .filter((line) => line.target === target)
    .map((line) => ({
      label: line.title,
      amount: line.amount,
      hint: `календар · ${line.categoryLabel}${
        line.paidByName ? ` · ${line.paidByName}` : ""
      }`,
      indent: true,
      skipSum: true,
    }));
}

export function PnlClient({ initial }: { initial: PnlPage }) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [openTech, setOpenTech] = useState(false);
  const [openAmort, setOpenAmort] = useState(false);
  const [openFuel, setOpenFuel] = useState(false);
  const [openOther, setOpenOther] = useState(false);
  const showTerebenets = terebenetsVisible(data.periodKey);
  const [channels, setChannels] = useState(initial.channels);
  const [kmitBnCosts, setKmitBnCosts] = useState(initial.kmitBnCosts);
  const [pozdnyakovaBnCosts, setPozdnyakovaBnCosts] = useState(
    initial.pozdnyakovaBnCosts
  );
  const [kozakBnCosts, setKozakBnCosts] = useState(initial.kozakBnCosts);
  const [terebenetsKasaCosts, setTerebenetsKasaCosts] = useState(
    initial.terebenetsKasaCosts
  );
  const [kmitKasaCosts, setKmitKasaCosts] = useState(initial.kmitKasaCosts);
  const [staticCosts, setStaticCosts] = useState(initial.staticCosts);

  useEffect(() => {
    setData(initial);
    setChannels(initial.channels);
    setKmitBnCosts(initial.kmitBnCosts);
    setPozdnyakovaBnCosts(initial.pozdnyakovaBnCosts);
    setKozakBnCosts(initial.kozakBnCosts);
    setTerebenetsKasaCosts(initial.terebenetsKasaCosts);
    setKmitKasaCosts(initial.kmitKasaCosts);
    setStaticCosts(initial.staticCosts);
  }, [initial]);

  const patch = async (payload: Record<string, unknown>, key: string) => {
    try {
      setBusy(key);
      const { data: next } = await axios.patch<PnlPage>("/api/pnl", {
        periodKey: data.periodKey,
        ...payload,
      });
      setData(next);
      setChannels(next.channels);
      setKmitBnCosts(next.kmitBnCosts);
      setPozdnyakovaBnCosts(next.pozdnyakovaBnCosts);
      setKozakBnCosts(next.kozakBnCosts);
      setTerebenetsKasaCosts(next.terebenetsKasaCosts);
      setKmitKasaCosts(next.kmitKasaCosts);
      setStaticCosts(next.staticCosts);
      toast.success(
        payload.section === "techDirectorBonus"
          ? "Оновлено З/П директорів"
          : payload.action === "accept"
            ? "Прийнято"
            : payload.action === "edit"
              ? "Відкрито для редагування"
              : "Збережено"
      );
    } catch (error) {
      const message =
        axios.isAxiosError(error) && typeof error.response?.data === "string"
          ? error.response.data
          : "Не вдалося зберегти";
      toast.error(message);
    } finally {
      setBusy(null);
    }
  };

  const live = useMemo(() => {
    const pc = data.computed.paymentCalendar;
    const income: BalLine[] = [
      {
        label: "Виторг готівка",
        amount: data.computed.cashRevenue,
        hint: "автомати · БД",
      },
      {
        label: "Виторг безготівка",
        amount: data.computed.cashlessRevenue,
        hint: "автомати · БД",
      },
    ];
    const expenses: BalLine[] = [
      {
        label: "Паливо",
        amount: data.computed.fuel,
        hint: "витрати техніків · БД",
      },
      ...data.computed.techFuel.map(
        (t): BalLine => ({
          label: t.name,
          amount: t.amount,
          indent: true,
          skipSum: true,
        })
      ),
      {
        label: "Поточні витрати",
        amount: data.computed.otherExpenses,
        hint:
          pc.other > 0
            ? "техніки · БД + календар"
            : "витрати техніків · БД",
      },
      ...data.computed.techOther.map(
        (t): BalLine => ({
          label: t.name,
          amount: t.amount,
          indent: true,
          skipSum: true,
        })
      ),
      ...calendarBalLines(pc, "other"),
      {
        label: "Амортизація",
        amount: data.computed.amortization,
        hint: "витрати техніків · БД",
      },
      ...data.computed.techAmortization.map(
        (t): BalLine => ({
          label: t.name,
          amount: t.amount,
          indent: true,
          skipSum: true,
        })
      ),
      {
        label: "Роялті 5%",
        amount: data.computed.royalty,
        hint: "від виторгу автоматів",
      },
      {
        label: "З/П техніків",
        amount: data.computed.techSalariesTotal,
        hint: "ставка + премія + ручні − утримання",
      },
      ...data.computed.techSalaries.map(
        (t): BalLine => ({
          label: t.name,
          amount: t.amount,
          indent: true,
          skipSum: true,
        })
      ),
      {
        label: "Премія технічний директор",
        amount: data.techDirectorBonus.amount,
        hint: "7% від перерахунку",
      },
      {
        label: "З/П Операційний директор",
        amount: data.opsDirectorSalary.amount,
        hint: "З/П техдір + премія",
      },
      { label: "Амортизація авто", amount: staticCosts.amortAuto },
      { label: "Витрати фільтра", amount: staticCosts.filterCost },
      { label: "Вчасно", amount: staticCosts.vchasno },
      { label: "З/П колцентру", amount: staticCosts.salaryCallcenter },
      { label: "З/П техдір", amount: staticCosts.salaryTechdir },
      { label: "З/П фін менеджер", amount: staticCosts.salaryFinmanager },
      { label: "З/П лічильники Олена", amount: staticCosts.salaryOlena },
      { label: "З/П Володимир склад", amount: staticCosts.salaryVolodymyr },
      { label: "Маркетинг", amount: staticCosts.marketing },
      {
        label: "Позднякова · комунальні",
        amount: pozdnyakovaBnCosts.utilities,
        hint: "безготівка · витрата",
      },
      {
        label: "Позднякова · оренда",
        amount: pozdnyakovaBnCosts.rent,
        hint: "безготівка · витрата",
      },
      {
        label: "Позднякова · податки",
        amount: pozdnyakovaBnCosts.taxes,
        hint: "безготівка · витрата",
      },
      {
        label: "Позднякова · банк комісія",
        amount: pozdnyakovaBnCosts.bankFee,
        hint: "безготівка · витрата",
      },
      {
        label: "Позднякова · інше",
        amount: pozdnyakovaBnCosts.other,
        hint: "безготівка · витрата",
      },
      {
        label: "Позднякова · запчастини",
        amount: pozdnyakovaBnCosts.parts,
        hint: "безготівка · витрата",
      },
      {
        label: "Позднякова · поточні витрати",
        amount: pozdnyakovaBnCosts.currentExpenses,
        hint: "безготівка · витрата",
      },
      {
        label: "Позднякова · рух коштів",
        amount: pozdnyakovaBnCosts.cashMovement,
        hint: "безготівка · не входить у прибуток",
        skipSum: true,
      },
      {
        label: "Кміть · комунальні",
        amount: kmitBnCosts.utilities,
        hint: "безготівка · витрата",
      },
      {
        label: "Кміть · оренда",
        amount: kmitBnCosts.rent,
        hint: "безготівка · витрата",
      },
      {
        label: "Кміть · податки",
        amount: kmitBnCosts.taxes,
        hint: "безготівка · витрата",
      },
      {
        label: "Кміть · банк комісія",
        amount: kmitBnCosts.bankFee,
        hint: "безготівка · витрата",
      },
      {
        label: "Кміть · інше",
        amount: kmitBnCosts.other,
        hint: "безготівка · витрата",
      },
      {
        label: "Козак · комунальні",
        amount: kozakBnCosts.utilities,
        hint: "безготівка · витрата",
      },
      {
        label: "Козак · оренда",
        amount: kozakBnCosts.rent,
        hint: "безготівка · витрата",
      },
      {
        label: "Козак · податки",
        amount: kozakBnCosts.taxes,
        hint: "безготівка · витрата",
      },
      {
        label: "Козак · кредит",
        amount: kozakBnCosts.credit,
        hint: "безготівка · витрата",
      },
      {
        label: "Козак · ремонт",
        amount: kozakBnCosts.repair,
        hint: "безготівка · витрата",
      },
      {
        label: "Козак · договори",
        amount: kozakBnCosts.contracts,
        hint: "безготівка · витрата",
      },
      {
        label: "Козак · вчасно",
        amount: kozakBnCosts.vchasno,
        hint: "безготівка · витрата",
      },
      ...(showTerebenets
        ? [
            {
              label: "Каса Теребенець · комунальні",
              amount: terebenetsKasaCosts.utilities,
              hint: "каса · витрата",
            },
            {
              label: "Каса Теребенець · оренда",
              amount: terebenetsKasaCosts.rent,
              hint: "каса · витрата",
            },
            {
              label: "Каса Теребенець · податки",
              amount: terebenetsKasaCosts.taxes,
              hint: "каса · витрата",
            },
            {
              label: "Каса Теребенець · банк комісія",
              amount: terebenetsKasaCosts.bankFee,
              hint: "каса · витрата",
            },
            {
              label: "Каса Теребенець · інше",
              amount: terebenetsKasaCosts.other,
              hint: "каса · витрата",
            },
            {
              label: "Каса Теребенець · маркетинг",
              amount: terebenetsKasaCosts.marketing,
              hint: "каса · витрата",
            },
            {
              label: "Каса Теребенець · зарплата",
              amount: terebenetsKasaCosts.salary,
              hint: "каса · витрата",
            },
            {
              label: "Каса Теребенець · кредит",
              amount: terebenetsKasaCosts.credit,
              hint: "каса · витрата",
            },
            {
              label: "Каса Теребенець · паливо",
              amount: terebenetsKasaCosts.fuel,
              hint: "каса · витрата",
            },
            {
              label: "Каса Теребенець · поліграфія",
              amount: terebenetsKasaCosts.printing,
              hint: "каса · витрата",
            },
            {
              label: "Каса Теребенець · поточні витрати",
              amount: terebenetsKasaCosts.currentExpenses,
              hint: "каса · витрата",
            },
          ]
        : []),
      {
        label: "Каса Кміть готівка · зборка",
        amount: kmitKasaCosts.collection,
        hint: "каса · витрата",
      },
      {
        label: "Каса Кміть готівка · З/П",
        amount: kmitKasaCosts.salary,
        hint: "каса · витрата",
      },
      {
        label: "Каса Кміть готівка · комунальні",
        amount: kmitKasaCosts.utilities,
        hint: "каса · витрата",
      },
      {
        label: "Каса Кміть готівка · оренда",
        amount: kmitKasaCosts.rent,
        hint: "каса · витрата",
      },
      {
        label: "Каса Кміть готівка · паливо",
        amount: kmitKasaCosts.fuel,
        hint: "каса · витрата",
      },
      {
        label: "Каса Кміть готівка · послуги зборки",
        amount: kmitKasaCosts.collectionServices,
        hint: "каса · витрата",
      },
      {
        label: "Каса Кміть готівка · поточні",
        amount: kmitKasaCosts.currentExpenses,
        hint: "каса · витрата",
      },
    ];
    const incomeTotal = round2(
      income.reduce((s, r) => s + (r.skipSum ? 0 : r.amount), 0)
    );
    const expenseTotal = round2(
      expenses.reduce((s, r) => s + (r.skipSum ? 0 : r.amount), 0)
    );
    return {
      income,
      expenses,
      incomeTotal,
      expenseTotal,
      profit: round2(incomeTotal - expenseTotal),
    };
  }, [data.computed, data.techDirectorBonus, data.opsDirectorSalary, staticCosts, kmitBnCosts, pozdnyakovaBnCosts, kozakBnCosts, terebenetsKasaCosts, kmitKasaCosts, showTerebenets]);

  const profit = live.profit;
  const actualIncome = round2(
    (showTerebenets ? channels.terebenetsCash + channels.terebenetsCashless : 0) +
      channels.kmitCashless +
      channels.kmitCash +
      channels.pozdnyakovaCashless +
      channels.kozakCashless
  );
  const recastProfit = round2(actualIncome - live.expenseTotal);
  const recastBase = round2(
    actualIncome -
      (live.expenseTotal -
        data.techDirectorBonus.amount -
        data.opsDirectorSalary.amount)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <label className="text-sm text-muted-foreground">Місяць</label>
          <Select
            value={data.periodKey}
            onValueChange={(v) => router.push(`/pnl?period=${v}`)}
          >
            <SelectTrigger className="w-[240px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {data.months.map((m) => (
                <SelectItem key={m.value} value={m.value}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-wrap items-stretch gap-3">
          <ProfitBox
            title="Операційний прибуток"
            profit={profit}
            income={live.incomeTotal}
            expenses={live.expenseTotal}
          />
          <ProfitBox
            title="Перерахунок від фактичних надходжень"
            profit={recastProfit}
            income={actualIncome}
            expenses={live.expenseTotal}
          />
        </div>
      </div>

      <section className="rounded-xl border bg-card p-4 shadow-sm">
        <h3 className="mb-2 font-medium">Виторг з автоматів</h3>
        <Line label="Виторг готівка" value={data.computed.cashRevenue} />
        <Line label="Виторг безготівка" value={data.computed.cashlessRevenue} />
        <Line label="Загальний виторг" value={data.computed.totalRevenue} />
      </section>

      <section className="rounded-xl border bg-card p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-medium">Каса / безготівка</h3>
            <p className="text-xs text-muted-foreground">
              Для перерахунку від фактичних надходжень
            </p>
          </div>
          <FormActions
            accepted={channels.accepted}
            busy={busy === "channels"}
            onSave={() =>
              void patch(
                { section: "channels", action: "save", ...channels },
                "channels"
              )
            }
            onAccept={() =>
              void patch(
                { section: "channels", action: "accept", ...channels },
                "channels"
              )
            }
            onEdit={() =>
              void patch(
                { section: "channels", action: "edit", ...channels },
                "channels"
              )
            }
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {showTerebenets ? (
            <>
              <MoneyField
                label="Готівка Теребенець"
                value={channels.terebenetsCash}
                disabled={channels.accepted}
                onChange={(v) =>
                  setChannels((s) => ({ ...s, terebenetsCash: num(v) }))
                }
              />
              <MoneyField
                label="Безготівка Теребенець"
                value={channels.terebenetsCashless}
                disabled={channels.accepted}
                onChange={(v) =>
                  setChannels((s) => ({ ...s, terebenetsCashless: num(v) }))
                }
              />
            </>
          ) : null}
          <MoneyField
            label="Безготівка Кміть"
            value={channels.kmitCashless}
            disabled={channels.accepted}
            onChange={(v) =>
              setChannels((s) => ({ ...s, kmitCashless: num(v) }))
            }
          />
          <MoneyField
            label="Готівка Кміть"
            value={channels.kmitCash}
            disabled={channels.accepted}
            onChange={(v) => setChannels((s) => ({ ...s, kmitCash: num(v) }))}
          />
          <MoneyField
            label="Безготівка Позднякова"
            value={channels.pozdnyakovaCashless}
            disabled={channels.accepted}
            onChange={(v) =>
              setChannels((s) => ({ ...s, pozdnyakovaCashless: num(v) }))
            }
          />
          <MoneyField
            label="Безготівка Козак"
            value={channels.kozakCashless}
            disabled={channels.accepted}
            onChange={(v) =>
              setChannels((s) => ({ ...s, kozakCashless: num(v) }))
            }
          />
        </div>
      </section>

      <BnCostBlock
        title="Безготівка Позднякова"
        hint="Витрати з рахунку ФОП. Входять у зелений прибуток, крім «Рух коштів»."
        costs={pozdnyakovaBnCosts}
        busy={busy === "pozdnyakovaBnCosts"}
        onChange={setPozdnyakovaBnCosts}
        onSave={() =>
          void patch(
            {
              section: "pozdnyakovaBnCosts",
              action: "save",
              ...pozdnyakovaBnCosts,
            },
            "pozdnyakovaBnCosts"
          )
        }
        onAccept={() =>
          void patch(
            {
              section: "pozdnyakovaBnCosts",
              action: "accept",
              ...pozdnyakovaBnCosts,
            },
            "pozdnyakovaBnCosts"
          )
        }
        onEdit={() =>
          void patch(
            {
              section: "pozdnyakovaBnCosts",
              action: "edit",
              ...pozdnyakovaBnCosts,
            },
            "pozdnyakovaBnCosts"
          )
        }
      />

      <KozakBnBlock
        costs={kozakBnCosts}
        busy={busy === "kozakBnCosts"}
        onChange={setKozakBnCosts}
        onSave={() =>
          void patch(
            { section: "kozakBnCosts", action: "save", ...kozakBnCosts },
            "kozakBnCosts"
          )
        }
        onAccept={() =>
          void patch(
            { section: "kozakBnCosts", action: "accept", ...kozakBnCosts },
            "kozakBnCosts"
          )
        }
        onEdit={() =>
          void patch(
            { section: "kozakBnCosts", action: "edit", ...kozakBnCosts },
            "kozakBnCosts"
          )
        }
      />

      <BnCostBlock
        title="Безготівка Кміть"
        hint="Витрати з рахунку ФОП. Входять у зелений прибуток."
        costs={kmitBnCosts}
        busy={busy === "kmitBnCosts"}
        onChange={setKmitBnCosts}
        onSave={() =>
          void patch(
            { section: "kmitBnCosts", action: "save", ...kmitBnCosts },
            "kmitBnCosts"
          )
        }
        onAccept={() =>
          void patch(
            { section: "kmitBnCosts", action: "accept", ...kmitBnCosts },
            "kmitBnCosts"
          )
        }
        onEdit={() =>
          void patch(
            { section: "kmitBnCosts", action: "edit", ...kmitBnCosts },
            "kmitBnCosts"
          )
        }
      />

      {showTerebenets ? (
        <TerebenetsKasaBlock
          costs={terebenetsKasaCosts}
          busy={busy === "terebenetsKasaCosts"}
          onChange={setTerebenetsKasaCosts}
          onSave={() =>
            void patch(
              {
                section: "terebenetsKasaCosts",
                action: "save",
                ...terebenetsKasaCosts,
              },
              "terebenetsKasaCosts"
            )
          }
          onAccept={() =>
            void patch(
              {
                section: "terebenetsKasaCosts",
                action: "accept",
                ...terebenetsKasaCosts,
              },
              "terebenetsKasaCosts"
            )
          }
          onEdit={() =>
            void patch(
              {
                section: "terebenetsKasaCosts",
                action: "edit",
                ...terebenetsKasaCosts,
              },
              "terebenetsKasaCosts"
            )
          }
        />
      ) : null}

      <KmitKasaBlock
        costs={kmitKasaCosts}
        busy={busy === "kmitKasaCosts"}
        onChange={setKmitKasaCosts}
        onSave={() =>
          void patch(
            {
              section: "kmitKasaCosts",
              action: "save",
              ...kmitKasaCosts,
            },
            "kmitKasaCosts"
          )
        }
        onAccept={() =>
          void patch(
            {
              section: "kmitKasaCosts",
              action: "accept",
              ...kmitKasaCosts,
            },
            "kmitKasaCosts"
          )
        }
        onEdit={() =>
          void patch(
            {
              section: "kmitKasaCosts",
              action: "edit",
              ...kmitKasaCosts,
            },
            "kmitKasaCosts"
          )
        }
      />

      <section className="rounded-xl border bg-card p-4 shadow-sm">
        <h3 className="mb-2 font-medium">З бази кабінету</h3>
        <button
          type="button"
          className="mt-2 flex w-full items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-left"
          onClick={() => setOpenFuel((v) => !v)}
        >
          <span className="flex items-center gap-2 text-sm">
            {openFuel ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
            <span>
              Паливо
              <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                Витрати техніків
              </span>
            </span>
          </span>
          <span className="tabular-nums text-sm font-medium">
            {money(data.computed.fuel)}
          </span>
        </button>
        {openFuel ? (
          <div className="mt-2 px-1">
            {data.computed.techFuel.length === 0 ? (
              <p className="text-sm text-muted-foreground">Немає нарахувань</p>
            ) : (
              data.computed.techFuel.map((t) => (
                <Line key={t.workerId} label={t.name} value={t.amount} />
              ))
            )}
          </div>
        ) : null}
        <button
          type="button"
          className="mt-2 flex w-full items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-left"
          onClick={() => setOpenOther((v) => !v)}
        >
          <span className="flex items-center gap-2 text-sm">
            {openOther ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
            <span>
              Поточні витрати
              <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                Інші витрати техніків
              </span>
            </span>
          </span>
          <span className="tabular-nums text-sm font-medium">
            {money(data.computed.otherExpenses)}
          </span>
        </button>
        {openOther ? (
          <div className="mt-2 px-1">
            {data.computed.techOther.length === 0 ? (
              <p className="text-sm text-muted-foreground">Немає нарахувань</p>
            ) : (
              data.computed.techOther.map((t) => (
                <Line key={t.workerId} label={t.name} value={t.amount} />
              ))
            )}
          </div>
        ) : null}
        <button
          type="button"
          className="mt-2 flex w-full items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-left"
          onClick={() => setOpenAmort((v) => !v)}
        >
          <span className="flex items-center gap-2 text-sm">
            {openAmort ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
            <span>
              Амортизація
              <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                Витрати техніків
              </span>
            </span>
          </span>
          <span className="tabular-nums text-sm font-medium">
            {money(data.computed.amortization)}
          </span>
        </button>
        {openAmort ? (
          <div className="mt-2 px-1">
            {data.computed.techAmortization.length === 0 ? (
              <p className="text-sm text-muted-foreground">Немає нарахувань</p>
            ) : (
              data.computed.techAmortization.map((t) => (
                <Line key={t.workerId} label={t.name} value={t.amount} />
              ))
            )}
          </div>
        ) : null}
        <Line
          label="Роялті 5%"
          value={data.computed.royalty}
          hint="Від загального виторгу автоматів"
        />
        <button
          type="button"
          className="mt-2 flex w-full items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-left"
          onClick={() => setOpenTech((v) => !v)}
        >
          <span className="flex items-center gap-2 text-sm">
            {openTech ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
            З/П техніків
          </span>
          <span className="tabular-nums text-sm font-medium">
            {money(data.computed.techSalariesTotal)}
          </span>
        </button>
        {openTech ? (
          <div className="mt-2 px-1">
            {data.computed.techSalaries.length === 0 ? (
              <p className="text-sm text-muted-foreground">Немає нарахувань</p>
            ) : (
              data.computed.techSalaries.map((t) => (
                <Line key={t.workerId} label={t.name} value={t.amount} />
              ))
            )}
          </div>
        ) : null}
        <div className="mt-2 flex items-start justify-between gap-3 py-1.5">
          <div>
            <p className="text-sm">Премія технічний директор</p>
            <p className="text-xs text-muted-foreground">
              {Math.round(PNL_TECHDIR_BONUS_RATE * 100)}% від перерахунку
              фактичних надходжень
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy === "techDirectorBonus"}
              onClick={() => {
                const bonus = round2(
                  Math.max(0, recastBase) * PNL_TECHDIR_BONUS_RATE
                );
                void patch(
                  {
                    section: "techDirectorBonus",
                    action: "save",
                    amount: bonus,
                    opsDirectorSalary: round2(
                      staticCosts.salaryTechdir + bonus
                    ),
                  },
                  "techDirectorBonus"
                );
              }}
            >
              <RefreshCw className="mr-1 h-3.5 w-3.5" />
              Оновити
            </Button>
            <p className="tabular-nums text-sm font-medium">
              {money(data.techDirectorBonus.amount)}
            </p>
          </div>
        </div>
        <Line
          label="З/П Операційний директор"
          value={data.opsDirectorSalary.amount}
          hint="З/П техдір + премія технічний директор"
        />
      </section>

      <section className="rounded-xl border bg-card p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-medium">Постійні витрати</h3>
          <FormActions
            accepted={staticCosts.accepted}
            busy={busy === "static"}
            onSave={() =>
              void patch(
                { section: "static", action: "save", ...staticCosts },
                "static"
              )
            }
            onAccept={() =>
              void patch(
                { section: "static", action: "accept", ...staticCosts },
                "static"
              )
            }
            onEdit={() =>
              void patch(
                { section: "static", action: "edit", ...staticCosts },
                "static"
              )
            }
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <MoneyField
            label="Амортизація авто"
            value={staticCosts.amortAuto}
            disabled={staticCosts.accepted}
            onChange={(v) =>
              setStaticCosts((s) => ({ ...s, amortAuto: num(v) }))
            }
          />
          <MoneyField
            label="Витрати фільтра"
            value={staticCosts.filterCost}
            disabled={staticCosts.accepted}
            onChange={(v) =>
              setStaticCosts((s) => ({ ...s, filterCost: num(v) }))
            }
          />
          <MoneyField
            label="Вчасно"
            value={staticCosts.vchasno}
            disabled={staticCosts.accepted}
            onChange={(v) => setStaticCosts((s) => ({ ...s, vchasno: num(v) }))}
          />
          <MoneyField
            label="З/П колцентру (перенесено в касу Кміть готівка з жовтня)"
            value={staticCosts.salaryCallcenter}
            disabled={staticCosts.accepted}
            onChange={(v) =>
              setStaticCosts((s) => ({ ...s, salaryCallcenter: num(v) }))
            }
          />
          <MoneyField
            label="З/П техдір"
            value={staticCosts.salaryTechdir}
            disabled={staticCosts.accepted}
            onChange={(v) =>
              setStaticCosts((s) => ({ ...s, salaryTechdir: num(v) }))
            }
          />
          <MoneyField
            label="З/П фін менеджер"
            value={staticCosts.salaryFinmanager}
            disabled={staticCosts.accepted}
            onChange={(v) =>
              setStaticCosts((s) => ({ ...s, salaryFinmanager: num(v) }))
            }
          />
          <MoneyField
            label="З/П лічильники Олена"
            value={staticCosts.salaryOlena}
            disabled={staticCosts.accepted}
            onChange={(v) =>
              setStaticCosts((s) => ({ ...s, salaryOlena: num(v) }))
            }
          />
          <MoneyField
            label="З/П Володимир склад"
            value={staticCosts.salaryVolodymyr}
            disabled={staticCosts.accepted}
            onChange={(v) =>
              setStaticCosts((s) => ({ ...s, salaryVolodymyr: num(v) }))
            }
          />
          <MoneyField
            label="Маркетинг"
            value={staticCosts.marketing}
            disabled={staticCosts.accepted}
            onChange={(v) =>
              setStaticCosts((s) => ({ ...s, marketing: num(v) }))
            }
          />
        </div>
      </section>

      <BalanceTable
        live={live}
        recast={{ income: actualIncome, profit: recastProfit }}
      />
    </div>
  );
}

function groupBalLines(rows: BalLine[]) {
  const groups: { row: BalLine; children: BalLine[] }[] = [];
  for (const row of rows) {
    if (row.indent && groups.length > 0) {
      groups[groups.length - 1].children.push(row);
    } else {
      groups.push({ row, children: [] });
    }
  }
  return groups;
}

function BalanceColumn({
  title,
  totalLabel,
  rows,
  total,
  tone,
  hideZero = false,
}: {
  title: string;
  totalLabel: string;
  rows: BalLine[];
  total: number;
  tone: "income" | "expense";
  hideZero?: boolean;
}) {
  const [openKeys, setOpenKeys] = useState<Record<string, boolean>>({});
  const head =
    tone === "income"
      ? "bg-emerald-600 text-white"
      : "bg-rose-600 text-white";
  const wrap =
    tone === "income"
      ? "border-emerald-200 dark:border-emerald-900"
      : "border-rose-200 dark:border-rose-900";
  const sumRow =
    tone === "income"
      ? "bg-emerald-100 text-emerald-950 dark:bg-emerald-950/70 dark:text-emerald-100"
      : "bg-rose-100 text-rose-950 dark:bg-rose-950/70 dark:text-rose-100";
  const amountClass =
    tone === "income"
      ? "text-emerald-700 dark:text-emerald-300"
      : "text-rose-700 dark:text-rose-300";

  const visible = groupBalLines(rows).flatMap((group, index) => {
    const children = hideZero
      ? group.children.filter((child) => child.amount !== 0)
      : group.children;
    const parentVisible =
      !hideZero || group.row.amount !== 0 || children.length > 0;
    if (!parentVisible) return [];
    return [{ ...group, children, key: `${index}-${group.row.label}` }];
  });

  return (
    <div className={`overflow-hidden rounded-xl border ${wrap}`}>
      <div className={`px-4 py-2.5 text-sm font-semibold ${head}`}>{title}</div>
      <table className="w-full text-sm">
        <tbody>
          {visible.map((group) => {
            const open = openKeys[group.key] === true;
            const canToggle = group.children.length > 0;
            return (
              <Fragment key={group.key}>
                <tr className="odd:bg-background even:bg-muted/20">
                  <td className="py-1.5 pr-2 pl-4 align-top">
                    <span className="inline-flex items-start gap-1">
                      {canToggle ? (
                        <button
                          type="button"
                          aria-expanded={open}
                          aria-label={open ? "Згорнути" : "Розгорнути"}
                          className="mt-0.5 text-muted-foreground hover:text-foreground"
                          onClick={() =>
                            setOpenKeys((current) => ({
                              ...current,
                              [group.key]: !open,
                            }))
                          }
                        >
                          {open ? (
                            <ChevronDown className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5" />
                          )}
                        </button>
                      ) : (
                        <span className="inline-block w-3.5" />
                      )}
                      <span>
                        {group.row.label}
                        {group.row.hint ? (
                          <span className="ml-1 text-xs text-muted-foreground">
                            · {group.row.hint}
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </td>
                  <td
                    className={`py-1.5 pr-4 text-right tabular-nums ${amountClass}`}
                  >
                    {money(group.row.amount)}
                  </td>
                </tr>
                {open
                  ? group.children.map((child, childIndex) => (
                      <tr
                        key={`${group.key}-${childIndex}`}
                        className="bg-muted/30 text-muted-foreground"
                      >
                        <td className="py-1.5 pr-2 pl-10 align-top">
                          <span>{child.label}</span>
                          {child.hint ? (
                            <span className="ml-1 text-xs text-muted-foreground">
                              · {child.hint}
                            </span>
                          ) : null}
                        </td>
                        <td className="py-1.5 pr-4 text-right tabular-nums">
                          {money(child.amount)}
                        </td>
                      </tr>
                    ))
                  : null}
              </Fragment>
            );
          })}
        </tbody>
        <tfoot>
          <tr className={sumRow}>
            <td className="px-4 py-2.5 font-semibold">{totalLabel}</td>
            <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
              {money(total)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function ProfitBox({
  title,
  profit,
  income,
  expenses,
  layout = "compact",
}: {
  title: string;
  profit: number;
  income: number;
  expenses: number;
  layout?: "compact" | "wide";
}) {
  const ok = profit >= 0;
  const wrap = ok
    ? "border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40"
    : "border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40";
  const amount = ok
    ? "text-emerald-700 dark:text-emerald-300"
    : "text-rose-700 dark:text-rose-300";

  if (layout === "wide") {
    return (
      <div
        className={`flex flex-wrap items-end justify-between gap-3 rounded-xl border px-4 py-4 ${
          ok
            ? "border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40"
            : "border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/40"
        }`}
      >
        <div>
          <p className="text-sm font-medium">{title}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {money(income)} − {money(expenses)}
          </p>
        </div>
        <p className={`text-2xl font-semibold tabular-nums ${amount}`}>
          {money(profit)}
        </p>
      </div>
    );
  }

  return (
    <div className={`min-w-[240px] rounded-xl border px-5 py-3 ${wrap}`}>
      <p className="text-xs text-muted-foreground">{title}</p>
      <p className="text-2xl font-semibold tabular-nums">{money(profit)}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Доходи {money(income)} · витрати {money(expenses)}
      </p>
    </div>
  );
}

function BalanceTable({
  live,
  recast,
}: {
  live: {
    income: BalLine[];
    expenses: BalLine[];
    incomeTotal: number;
    expenseTotal: number;
    profit: number;
  };
  recast: { income: number; profit: number };
}) {
  const [showZeroExpenses, setShowZeroExpenses] = useState(false);
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-medium">Баланс місяця</h3>
          <p className="text-sm text-muted-foreground">
            Ліва колонка — доходи, права — витрати. Операційний прибуток = разом
            доходів − разом витрат. Перерахунок бере доходи з «Каса / безготівка».
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4"
            checked={showZeroExpenses}
            onChange={(event) => setShowZeroExpenses(event.target.checked)}
          />
          Показувати нульові витрати
        </label>
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <BalanceColumn
          title="Доходи"
          totalLabel="Разом доходів"
          rows={live.income}
          total={live.incomeTotal}
          tone="income"
        />
        <BalanceColumn
          title="Витрати"
          totalLabel="Разом витрат"
          rows={live.expenses}
          total={live.expenseTotal}
          tone="expense"
          hideZero={!showZeroExpenses}
        />
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <ProfitBox
          layout="wide"
          title="Операційний прибуток (баланс)"
          profit={live.profit}
          income={live.incomeTotal}
          expenses={live.expenseTotal}
        />
        <ProfitBox
          layout="wide"
          title="Перерахунок від фактичних надходжень"
          profit={recast.profit}
          income={recast.income}
          expenses={live.expenseTotal}
        />
      </div>
    </section>
  );
}

function KozakBnBlock({
  costs,
  busy,
  onChange,
  onSave,
  onAccept,
  onEdit,
}: {
  costs: PnlKozakBnCosts;
  busy: boolean;
  onChange: (next: PnlKozakBnCosts) => void;
  onSave: () => void;
  onAccept: () => void;
  onEdit: () => void;
}) {
  const locked = costs.accepted;
  return (
    <section className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-medium">Безготівка Козак</h3>
          <p className="text-xs text-muted-foreground">
            Витрати з рахунку ФОП Козак. Входять у зелений прибуток.
          </p>
        </div>
        <FormActions
          accepted={locked}
          busy={busy}
          onSave={onSave}
          onAccept={onAccept}
          onEdit={onEdit}
        />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <MoneyField
          label="Комунальні"
          value={costs.utilities}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, utilities: num(v) })}
        />
        <MoneyField
          label="Оренда"
          value={costs.rent}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, rent: num(v) })}
        />
        <MoneyField
          label="Податки"
          value={costs.taxes}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, taxes: num(v) })}
        />
        <MoneyField
          label="Кредит"
          value={costs.credit}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, credit: num(v) })}
        />
        <MoneyField
          label="Ремонт"
          value={costs.repair}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, repair: num(v) })}
        />
        <MoneyField
          label="Договори"
          value={costs.contracts}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, contracts: num(v) })}
        />
        <MoneyField
          label="Вчасно"
          value={costs.vchasno}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, vchasno: num(v) })}
        />
      </div>
    </section>
  );
}

function BnCostBlock<T extends PnlBnCosts>({
  title,
  hint,
  costs,
  busy,
  onChange,
  onSave,
  onAccept,
  onEdit,
}: {
  title: string;
  hint: string;
  costs: T;
  busy: boolean;
  onChange: (next: T) => void;
  onSave: () => void;
  onAccept: () => void;
  onEdit: () => void;
}) {
  const locked = costs.accepted;
  const pozd = (
    "parts" in costs &&
    "currentExpenses" in costs &&
    "cashMovement" in costs
      ? costs
      : null
  ) as PnlPozdnyakovaBnCosts | null;
  return (
    <section className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-medium">{title}</h3>
          <p className="text-xs text-muted-foreground">{hint}</p>
        </div>
        <FormActions
          accepted={locked}
          busy={busy}
          onSave={onSave}
          onAccept={onAccept}
          onEdit={onEdit}
        />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <MoneyField
          label="Комунальні"
          value={costs.utilities}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, utilities: num(v) })}
        />
        <MoneyField
          label="Оренда"
          value={costs.rent}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, rent: num(v) })}
        />
        <MoneyField
          label="Податки"
          value={costs.taxes}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, taxes: num(v) })}
        />
        <MoneyField
          label="Банк комісія"
          value={costs.bankFee}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, bankFee: num(v) })}
        />
        <MoneyField
          label="Інше"
          value={costs.other}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, other: num(v) })}
        />
        {pozd ? (
          <>
            <MoneyField
              label="Запчастини"
              value={pozd.parts}
              disabled={locked}
              onChange={(v) =>
                onChange({ ...costs, parts: num(v) } as T)
              }
            />
            <MoneyField
              label="Поточні витрати"
              value={pozd.currentExpenses}
              disabled={locked}
              onChange={(v) =>
                onChange({ ...costs, currentExpenses: num(v) } as T)
              }
            />
            <MoneyField
              label="Рух коштів (довідково)"
              value={pozd.cashMovement}
              disabled={locked}
              onChange={(v) =>
                onChange({ ...costs, cashMovement: num(v) } as T)
              }
            />
          </>
        ) : null}
      </div>
    </section>
  );
}

function TerebenetsKasaBlock({
  costs,
  busy,
  onChange,
  onSave,
  onAccept,
  onEdit,
}: {
  costs: PnlTerebenetsKasaCosts;
  busy: boolean;
  onChange: (next: PnlTerebenetsKasaCosts) => void;
  onSave: () => void;
  onAccept: () => void;
  onEdit: () => void;
}) {
  const locked = costs.accepted;
  return (
    <section className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-medium">Каса Теребенець</h3>
          <p className="text-xs text-muted-foreground">
            Витрати з каси. Входять у зелений прибуток, крім «Рух коштів».
          </p>
        </div>
        <FormActions
          accepted={locked}
          busy={busy}
          onSave={onSave}
          onAccept={onAccept}
          onEdit={onEdit}
        />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <MoneyField
          label="Комунальні"
          value={costs.utilities}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, utilities: num(v) })}
        />
        <MoneyField
          label="Оренда"
          value={costs.rent}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, rent: num(v) })}
        />
        <MoneyField
          label="Податки"
          value={costs.taxes}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, taxes: num(v) })}
        />
        <MoneyField
          label="Банк комісія"
          value={costs.bankFee}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, bankFee: num(v) })}
        />
        <MoneyField
          label="Інше"
          value={costs.other}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, other: num(v) })}
        />
        <MoneyField
          label="Маркетинг"
          value={costs.marketing}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, marketing: num(v) })}
        />
        <MoneyField
          label="Зарплата"
          value={costs.salary}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, salary: num(v) })}
        />
        <MoneyField
          label="Кредит"
          value={costs.credit}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, credit: num(v) })}
        />
        <MoneyField
          label="Паливо"
          value={costs.fuel}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, fuel: num(v) })}
        />
        <MoneyField
          label="Рух коштів (довідково)"
          value={costs.cashMovement}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, cashMovement: num(v) })}
        />
        <MoneyField
          label="Поліграфія"
          value={costs.printing}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, printing: num(v) })}
        />
        <MoneyField
          label="Поточні витрати"
          value={costs.currentExpenses}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, currentExpenses: num(v) })}
        />
      </div>
    </section>
  );
}

function KmitKasaBlock({
  costs,
  busy,
  onChange,
  onSave,
  onAccept,
  onEdit,
}: {
  costs: PnlKmitKasaCosts;
  busy: boolean;
  onChange: (next: PnlKmitKasaCosts) => void;
  onSave: () => void;
  onAccept: () => void;
  onEdit: () => void;
}) {
  const locked = costs.accepted;
  return (
    <section className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-medium">Каса Кміть готівка</h3>
          <p className="text-xs text-muted-foreground">
            Витрати з каси. Входять у зелений прибуток, крім «Рух коштів».
          </p>
        </div>
        <FormActions
          accepted={locked}
          busy={busy}
          onSave={onSave}
          onAccept={onAccept}
          onEdit={onEdit}
        />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <MoneyField
          label="Зборка"
          value={costs.collection}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, collection: num(v) })}
        />
        <MoneyField
          label="З/П"
          value={costs.salary}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, salary: num(v) })}
        />
        <MoneyField
          label="Комунальні"
          value={costs.utilities}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, utilities: num(v) })}
        />
        <MoneyField
          label="Оренда"
          value={costs.rent}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, rent: num(v) })}
        />
        <MoneyField
          label="Паливо"
          value={costs.fuel}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, fuel: num(v) })}
        />
        <MoneyField
          label="Послуги зборки"
          value={costs.collectionServices}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, collectionServices: num(v) })}
        />
        <MoneyField
          label="Поточні"
          value={costs.currentExpenses}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, currentExpenses: num(v) })}
        />
        <MoneyField
          label="Рух коштів (довідково)"
          value={costs.cashMovement}
          disabled={locked}
          onChange={(v) => onChange({ ...costs, cashMovement: num(v) })}
        />
      </div>
    </section>
  );
}

function FormActions({
  accepted,
  busy,
  onSave,
  onAccept,
  onEdit,
}: {
  accepted: boolean;
  busy: boolean;
  onSave: () => void;
  onAccept: () => void;
  onEdit: () => void;
}) {
  if (accepted) {
    return (
      <Button size="sm" variant="outline" disabled={busy} onClick={onEdit}>
        Редагувати
      </Button>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" disabled={busy} onClick={onSave}>
        Зберегти
      </Button>
      <Button size="sm" disabled={busy} onClick={onAccept}>
        Прийняти
      </Button>
    </div>
  );
}
