"use client";

import { ArrowRight } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  STANCE_DIALOGUE_CONSENT_ITEMS,
  STANCE_DIALOGUE_DISCLAIMER,
} from "../shared/consent";
import type { DialogueTopic } from "../shared/types";
import { MaterialSources } from "./material-sources";

const FLOW = [
  {
    title: "立場を選ぶ",
    body: "賛成か反対かを4段階で選び、理由を挙げます。",
  },
  {
    title: "向こう側のAIと話す",
    body: "あなたと反対の側の声を預かるAIが相手です。区の資料や会議の記録に残っている言葉をもとに話します。",
  },
  {
    title: "相手の気持ちを言葉にする",
    body: "向こう側の人がいちばん守りたいものは何か。あなたの言葉で書きます。",
  },
  {
    title: "歩み寄れる点を探す",
    body: "議会や審議会で実際に出ている案から選ぶか、自分で書きます。「歩み寄れない」も選べます。",
  },
] as const;

/** 入口。前提・進み方・保存の扱いを読んでもらってから始める。 */
export function DialogueIntro({
  topic,
  error,
  onStart,
}: {
  topic: DialogueTopic;
  /** 続きの読みこみに失敗したときの文面。 */
  error: string | null;
  onStart: () => void;
}) {
  const [agreed, setAgreed] = useState(false);
  const consentId = useId();

  return (
    <div className="bg-white">
      <div className="mx-auto max-w-2xl space-y-16 px-6 pb-24 pt-12">
        <header className="space-y-6">
          <p className="text-sm font-bold text-primary-strong">
            立場をこえる対話
          </p>
          <div
            aria-hidden="true"
            className="relative h-40 w-64 text-sm font-bold"
          >
            <div className="absolute left-0 top-0 flex size-40 items-center rounded-full border-2 border-dialogue-for bg-dialogue-for-bg pl-6 text-dialogue-for">
              賛成
            </div>
            <div className="absolute left-24 top-0 flex size-40 items-center justify-end rounded-full border-2 border-dialogue-against bg-dialogue-against-bg pr-6 text-dialogue-against mix-blend-multiply">
              反対
            </div>
            <div className="absolute left-24 top-0 flex h-40 w-16 items-center justify-center text-2xl text-dialogue-bridge">
              ？
            </div>
          </div>
          <div className="space-y-4">
            <h1 className="text-3xl font-bold leading-snug text-mirai-text">
              向こう側と、
              <br />
              話してみる。
            </h1>
            <p className="text-base font-bold text-mirai-text-secondary">
              {topic.title}
            </p>
            <p className="text-base leading-8 text-mirai-text">
              賛成か反対かを選ぶと、あえて反対の側の声を預かるAIが相手になります。言い負かすための対話ではありません。相手が何を大事にしているかを知り、歩み寄れる点があるかを一緒に探します。
            </p>
            <p className="text-sm text-mirai-text-muted">
              目安は10分ほど。途中でやめても、続きから再開できます。
            </p>
          </div>
        </header>

        <section className="space-y-6">
          <h2 className="text-xl font-bold text-mirai-text">
            まず、いまの状況
          </h2>
          <ol className="space-y-6">
            {topic.premise.map((item, index) => (
              <li key={item.materialId} className="flex gap-4">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-mirai-surface-grouped text-sm font-bold text-mirai-text">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-base leading-8 text-mirai-text">
                    {item.text}
                  </p>
                  <MaterialSources
                    topic={topic}
                    ids={[item.materialId]}
                    heading="出どころ"
                  />
                </div>
              </li>
            ))}
          </ol>
          <p className="text-xs text-mirai-text-muted">{topic.statusNote}</p>
        </section>

        <section className="space-y-6">
          <h2 className="text-xl font-bold text-mirai-text">進み方</h2>
          <ol className="space-y-6">
            {FLOW.map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-strong text-sm font-bold text-white">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <h3 className="text-base font-bold leading-8 text-mirai-text">
                    {step.title}
                  </h3>
                  <p className="text-sm leading-7 text-mirai-text-secondary">
                    {step.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-mirai-text">声の数について</h2>
          <p className="text-sm leading-7 text-mirai-text-secondary">
            {topic.balanceNote.text}
          </p>
          <MaterialSources
            topic={topic}
            ids={[topic.balanceNote.materialId]}
            heading="区の整理"
          />
        </section>

        <section className="space-y-6 rounded-2xl bg-mirai-surface-gray p-6">
          <h2 className="text-xl font-bold text-mirai-text">
            始める前に、確認してください
          </h2>
          <ul className="space-y-4 text-sm leading-7 text-mirai-text">
            {STANCE_DIALOGUE_CONSENT_ITEMS.map((item) => (
              <li key={item} className="flex gap-2">
                <span
                  aria-hidden="true"
                  className="mt-2 size-2 shrink-0 rounded-full bg-mirai-text-muted"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <p className="text-sm font-bold leading-7 text-mirai-text">
            {STANCE_DIALOGUE_DISCLAIMER}
          </p>
          <label
            htmlFor={consentId}
            className="flex cursor-pointer items-center gap-4 rounded-lg bg-white p-4 text-sm font-bold text-mirai-text"
          >
            <input
              id={consentId}
              type="checkbox"
              checked={agreed}
              onChange={(event) => setAgreed(event.target.checked)}
              className="size-6 shrink-0 accent-primary-strong"
            />
            上の内容を確認しました
          </label>
          {error && (
            <p role="alert" className="text-sm font-bold text-destructive">
              {error}
            </p>
          )}
          <Button
            type="button"
            disabled={!agreed}
            onClick={onStart}
            className="h-14 w-full text-base"
          >
            立場を選ぶ
            <ArrowRight aria-hidden="true" className="size-4" />
          </Button>
        </section>
      </div>
    </div>
  );
}
