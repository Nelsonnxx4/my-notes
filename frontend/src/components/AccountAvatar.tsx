import { BowtieCat, Dolphin, PinkJellyfish, RedCrab, RedOctopus, SeaTurtle } from "trazo-stickers";

const stickers = [BowtieCat, Dolphin, PinkJellyfish, RedCrab, RedOctopus, SeaTurtle];

export default function AccountAvatar({ userId = "", large = false }: { userId?: string; large?: boolean }) {
  let index = 0;
  for (const char of userId) index = (index * 31 + char.charCodeAt(0)) >>> 0;
  const Sticker = stickers[index % stickers.length];

  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full bg-[var(--app-focus-soft)] ${large ? "size-20" : "size-10"}`}>
      <Sticker size={large ? 72 : 40} />
    </span>
  );
}
