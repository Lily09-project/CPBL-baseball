import { FAVOURITE_LIMIT, favouriteKey } from "../lib/favourites";
import { useStoredList } from "../lib/storedList";
import type { PlayerType } from "../lib/types";
import { Icon } from "./Icon";
import "./FavouriteButton.css";

/** Keeps a player in this browser's favourites. `compact` is the star alone, for table rows. */
export function FavouriteButton({ id, type, name, compact = false }: { id: string; type: PlayerType; name: string; compact?: boolean }) {
  const { ids, change } = useStoredList(favouriteKey(type));
  const saved = ids.includes(id);
  const full = !saved && ids.length >= FAVOURITE_LIMIT;
  const toggle = () => change(saved ? ids.filter((other) => other !== id) : [...ids, id]);
  if (compact) {
    return (
      <button type="button" className="favourite-star" aria-pressed={saved} aria-label={`收藏 ${name}`} disabled={full}
        title={full ? `已滿 ${FAVOURITE_LIMIT} 位` : undefined} onClick={toggle}>
        <Icon name="star" size={18} />
      </button>
    );
  }
  return (
    <button type="button" className="btn favourite-button" data-saved={saved || undefined} disabled={full} onClick={toggle}>
      <Icon name="star" size={18} />
      {full ? `收藏已滿 ${FAVOURITE_LIMIT} 位` : saved ? "取消收藏" : "收藏球員"}
    </button>
  );
}
