import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * 資料の案内役のキャラクター。
 * だれが話しているかを顔で見分けられるようにする飾りなので、読み上げには出さない。
 */
export function Guide({
  size = 40,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <Image
      src="/img/document-chat/guide.svg"
      alt=""
      width={size}
      height={size}
      className={cn("shrink-0 rounded-full", className)}
    />
  );
}
