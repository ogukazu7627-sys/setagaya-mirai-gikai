"use client";

import { ArrowRight, Check, ExternalLink } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { routes } from "@/lib/routes";
import { STANCE_DIALOGUE_DISCLAIMER } from "../shared/consent";
import type {
  BridgeChoice,
  DialogueCard,
  DialogueTopic,
  Side,
} from "../shared/types";
import { CARD_FIELD_ORDER, cardFieldLabels } from "./card-fields";
import { CardFieldMark, CardSheet } from "./card-sheet";
import { BridgeHeader, DialogueShell, SoftCard } from "./dialogue-ui";

const EXIT_LINK_CLASS =
  "flex items-center gap-4 rounded-3xl bg-mirai-surface-gray p-4 text-sm font-bold leading-7 text-primary-strong hover:bg-mirai-surface-grouped";

/** 保存したあとの1枚。読むだけの形で見せ、公式の情報への出口を置く。 */
export function DialogueCardDone({
  topic,
  card,
  bridgeChoice,
  userSide,
  busy,
  onRestart,
}: {
  topic: DialogueTopic;
  card: DialogueCard;
  bridgeChoice: BridgeChoice;
  userSide: Side;
  busy: boolean;
  onRestart: () => void;
}) {
  const labels = cardFieldLabels(bridgeChoice === "no_bridge");
  return (
    <DialogueShell>
      <BridgeHeader
        chip={
          <>
            <Check aria-hidden="true" className="size-4" />
            保存しました
          </>
        }
        title="逆の立場のAIと話した、あなたの1枚"
      />

      <CardSheet title={topic.title}>
        {CARD_FIELD_ORDER.filter((key) => card[key].trim()).map((key) => (
          <section key={key} className="space-y-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-mirai-text-secondary">
              <CardFieldMark field={key} userSide={userSide} />
              {labels[key]}
            </h2>
            <p className="whitespace-pre-wrap text-base leading-8 text-mirai-text">
              {card[key]}
            </p>
          </section>
        ))}
      </CardSheet>

      <p className="px-2 text-sm leading-7 text-mirai-text-secondary">
        {STANCE_DIALOGUE_DISCLAIMER}
        区に意見を伝えたいときは、区の公式ページで受付の方法を確かめてください。
      </p>

      <SoftCard className="space-y-4">
        <h2 className="text-xl font-bold text-mirai-text">もっと知る</h2>
        <ul className="space-y-2">
          {topic.exits.map((exit) => (
            <li key={exit.url}>
              <a
                href={exit.url}
                target="_blank"
                rel="noopener noreferrer"
                className={EXIT_LINK_CLASS}
              >
                <span className="min-w-0 flex-1">{exit.label}</span>
                <ExternalLink aria-hidden="true" className="size-4 shrink-0" />
              </a>
            </li>
          ))}
          {topic.relatedBills.map((bill) => (
            <li key={bill.billId}>
              <Link
                href={routes.billDetail(bill.billId)}
                className={EXIT_LINK_CLASS}
              >
                <span className="min-w-0 flex-1">
                  みらい議会の記事：{bill.label}
                </span>
                <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      </SoftCard>

      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={onRestart}
        className="h-14 w-full border-mirai-border text-base"
      >
        別の立場を選んで、もう一度話す
      </Button>
    </DialogueShell>
  );
}
