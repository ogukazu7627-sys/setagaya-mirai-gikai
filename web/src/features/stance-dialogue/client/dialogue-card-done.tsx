"use client";

import { Check, ExternalLink } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { routes } from "@/lib/routes";
import { STANCE_DIALOGUE_DISCLAIMER } from "../shared/consent";
import type {
  BridgeChoice,
  DialogueCard,
  DialogueTopic,
} from "../shared/types";
import { CARD_FIELD_ORDER, cardFieldLabels } from "./card-fields";

/** 保存したあとの1枚。読むだけの形で見せ、公式の情報への出口を置く。 */
export function DialogueCardDone({
  topic,
  card,
  bridgeChoice,
  busy,
  onRestart,
}: {
  topic: DialogueTopic;
  card: DialogueCard;
  bridgeChoice: BridgeChoice;
  busy: boolean;
  onRestart: () => void;
}) {
  const labels = cardFieldLabels(bridgeChoice === "no_bridge");
  return (
    <div className="bg-white">
      <div className="mx-auto max-w-2xl space-y-12 px-6 pb-24 pt-12">
        <header className="space-y-4">
          <p className="flex items-center gap-2 text-sm font-bold text-dialogue-bridge">
            <Check aria-hidden="true" className="size-4" />
            保存しました
          </p>
          <h1 className="text-2xl font-bold leading-snug text-mirai-text">
            向こう側と話した、あなたの1枚
          </h1>
        </header>
        <article className="space-y-6 rounded-2xl border-2 border-dialogue-bridge bg-dialogue-bridge-bg p-6">
          <p className="text-xs font-bold text-dialogue-bridge">
            {topic.title}
          </p>
          {CARD_FIELD_ORDER.filter((key) => card[key].trim()).map((key) => (
            <section key={key} className="space-y-2">
              <h2 className="text-sm font-bold text-mirai-text-secondary">
                {labels[key]}
              </h2>
              <p className="whitespace-pre-wrap text-base leading-8 text-mirai-text">
                {card[key]}
              </p>
            </section>
          ))}
        </article>
        <p className="text-sm leading-7 text-mirai-text-secondary">
          {STANCE_DIALOGUE_DISCLAIMER}
          区に意見を伝えたいときは、区の公式ページで受付の方法を確かめてください。
        </p>
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-mirai-text">もっと知る</h2>
          <ul className="space-y-4">
            {topic.exits.map((exit) => (
              <li key={exit.url}>
                <a
                  href={exit.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-start gap-2 text-sm font-bold leading-7 text-primary-strong underline underline-offset-4"
                >
                  {exit.label}
                  <ExternalLink
                    aria-hidden="true"
                    className="mt-2 size-4 shrink-0"
                  />
                </a>
              </li>
            ))}
            {topic.relatedBills.map((bill) => (
              <li key={bill.billId}>
                <Link
                  href={routes.billDetail(bill.billId)}
                  className="text-sm font-bold leading-7 text-primary-strong underline underline-offset-4"
                >
                  みらい議会の記事：{bill.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={onRestart}
          className="h-14 w-full text-base"
        >
          別の立場を選んで、もう一度話す
        </Button>
      </div>
    </div>
  );
}
