import { Coffee, Compass, HeartPulse, MapPin, ShoppingBag, Store, Utensils, Wrench } from "lucide-react";

const palette = [
  ["#163f35", "#286856", "#daedb4", Store],
  ["#542b25", "#a3593e", "#ffddad", Utensils],
  ["#243749", "#486e83", "#bde7ed", ShoppingBag],
  ["#423750", "#745a82", "#edd5f5", HeartPulse],
  ["#263640", "#586473", "#f8d6ac", Wrench],
  ["#483421", "#8b6242", "#f3dcb1", Coffee],
  ["#165051", "#387a66", "#d1edd3", Compass],
] as const;

function theme(category: string) {
  const c = category.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/cafe|bakery|panader/.test(c)) return palette[5];
  if (/food|restaurant|gastronom|comida/.test(c)) return palette[1];
  if (/health|salud|beaut|bellez/.test(c)) return palette[3];
  if (/auto|motor/.test(c)) return palette[4];
  if (/hosped|hotel|tour|experien/.test(c)) return palette[6];
  if (/retail|comerc|shop|store/.test(c)) return palette[2];
  return palette[0];
}

export function ListingArtwork({ category, municipality, label }: { category: string; municipality?: string | null; label: string }) {
  const [base, mid, accent, Icon] = theme(category);
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ color: accent, background: `linear-gradient(115deg,${base},${mid})` }}>
      <div aria-hidden="true" className="absolute -right-12 -top-28 h-[24rem] w-[24rem] rounded-full border border-current opacity-30" />
      <div aria-hidden="true" className="absolute -right-4 -top-20 h-[20rem] w-[20rem] rounded-full border border-current opacity-30" />
      <Icon aria-hidden="true" strokeWidth={1} className="absolute right-9 top-1/2 h-24 w-24 -translate-y-1/2 opacity-45 sm:h-32 sm:w-32" />
      {municipality && <div aria-hidden="true" className="absolute right-5 top-4 hidden items-center gap-1.5 text-xs font-semibold sm:flex"><MapPin size={12} />{municipality}</div>}
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function ListingInitials({ name }: { name: string }) {
  const initials = name.match(/[\p{L}\p{N}]+/gu)?.slice(0, 2).map(word => Array.from(word)[0]).join("").toLocaleUpperCase("es-PR") || "PR";
  return <span aria-hidden="true" className="grid h-full w-full place-items-center rounded-lg bg-[#eaf1e8] font-display text-xl font-bold text-[#204c43] sm:text-2xl">{initials}</span>;
}
