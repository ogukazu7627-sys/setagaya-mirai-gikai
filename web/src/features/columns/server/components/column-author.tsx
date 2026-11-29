import "server-only";

import Image from "next/image";
import {
  type ColumnAuthorProfile,
  findColumnAuthorProfile,
  splitColumnAuthorName,
} from "../../shared/authors";
import type { Column } from "../../shared/types";
import { formatColumnDate } from "../../shared/utils/format-column-date";

function ColumnAuthorAvatar({
  profile,
  size,
  className,
  priority = false,
}: {
  profile: ColumnAuthorProfile;
  size: number;
  className: string;
  /** 最初の画面に入るときは true（遅れて読みこまない） */
  priority?: boolean;
}) {
  return (
    <Image
      src={profile.avatarSrc}
      alt={`${profile.name}の写真`}
      width={size}
      height={size}
      priority={priority}
      className={`flex-none rounded-full bg-mirai-surface-gray object-cover ${className}`}
    />
  );
}

function ColumnAuthorName({
  author,
  className,
}: {
  author: string;
  className: string;
}) {
  const { name, reading } = splitColumnAuthorName(author);
  return (
    <p className={`font-bold ${className}`}>
      {name}
      {reading ? (
        <small className="ml-2 text-[12px] font-medium text-mirai-text-muted">
          {reading}
        </small>
      ) : null}
    </p>
  );
}

/** 題名の下に出す作者の欄（アイコン・名前・読み・日付・読む時間） */
export function ColumnByline({
  column,
  className = "",
  priority = false,
}: {
  column: Pick<Column, "author" | "created" | "updated" | "readingMinutes">;
  className?: string;
  /** 最初の画面に入る場所で使うときは true（アイコンを遅れて読みこまない） */
  priority?: boolean;
}) {
  const profile = findColumnAuthorProfile(column.author);
  const isUpdated = column.updated !== column.created;

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {profile ? (
        <ColumnAuthorAvatar
          profile={profile}
          size={48}
          className="size-12"
          priority={priority}
        />
      ) : null}
      <div>
        <ColumnAuthorName
          author={column.author}
          className="text-base leading-6"
        />
        <p className="text-[13px] leading-5 text-mirai-text-muted">
          <time dateTime={column.created}>
            {formatColumnDate(column.created)}
          </time>
          {isUpdated ? (
            <>
              ・更新{" "}
              <time dateTime={column.updated}>
                {formatColumnDate(column.updated)}
              </time>
            </>
          ) : null}
          ・読むのに約{column.readingMinutes}分
        </p>
      </div>
    </div>
  );
}

/** 記事の終わりに出す「書いた人」のカード */
export function ColumnAuthorCard({ author }: { author: string }) {
  const profile = findColumnAuthorProfile(author);

  return (
    <aside
      className={`mt-8 grid gap-4 rounded-2xl bg-mirai-surface p-6 ${
        profile ? "grid-cols-[72px_1fr]" : ""
      }`}
    >
      {profile ? (
        <ColumnAuthorAvatar
          profile={profile}
          size={72}
          className="size-[72px]"
        />
      ) : null}
      <div>
        <p className="text-xs leading-5 font-bold text-mirai-text-muted">
          書いた人
        </p>
        <ColumnAuthorName author={author} className="text-lg leading-7" />
        {profile ? (
          <p className="mt-2 text-sm leading-6 text-mirai-text-secondary">
            {profile.bio}
          </p>
        ) : null}
      </div>
    </aside>
  );
}
