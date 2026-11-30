import type { BankTransferSection } from "@/lib/settlements";

function uah(amount: number) {
  return `${amount.toLocaleString("uk-UA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} грн`;
}

export function BankTransfers({ section }: { section: BankTransferSection }) {
  return (
    <section className="space-y-3 rounded-lg border border-sky-200 bg-sky-50/60 p-4 dark:border-sky-900 dark:bg-sky-950/30">
      <div className="space-y-1">
        <h3 className="text-sm font-medium">Списання з рахунку {section.payer}</h3>
        <p className="max-w-3xl text-sm text-muted-foreground">
          {section.source}. Ці суми не входять у сальдо нижче: у звірці ті самі
          гроші вже стоять так, як їх розніс Грищенко. У банку призначення
          однакове: {section.purpose}.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="px-2 py-1 font-medium">Дата</th>
              <th className="px-2 py-1 text-right font-medium">Ми відправили</th>
              <th className="px-2 py-1 font-medium">Як рознесено в книзі</th>
            </tr>
          </thead>
          <tbody>
            {section.transfers.map((transfer) => {
              const matches = Math.abs(transfer.splitTotal - transfer.amount) < 0.02;
              return (
                <tr key={transfer.id} className="border-t border-sky-200/80 dark:border-sky-900">
                  <td className="whitespace-nowrap px-2 py-2">{transfer.dateLabel}</td>
                  <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums font-medium">
                    {uah(transfer.amount)}
                  </td>
                  <td className="px-2 py-2">
                    {transfer.splits.length === 0 ? (
                      <span className="text-muted-foreground">у книзі на цю дату видач немає</span>
                    ) : (
                      <span>
                        {transfer.splits
                          .map((split) =>
                            split.detail
                              ? `${split.category} ${uah(split.uah)} (${split.detail})`
                              : `${split.category} ${uah(split.uah)}`
                          )
                          .join(" · ")}
                        {matches ? null : (
                          <span className="mt-1 block text-rose-700 dark:text-rose-300">
                            у книзі разом {uah(transfer.splitTotal)}
                          </span>
                        )}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-sky-200 font-medium dark:border-sky-900">
              <td className="px-2 py-2">Разом</td>
              <td className="px-2 py-2 text-right tabular-nums">{uah(section.total)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
