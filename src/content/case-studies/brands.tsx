import { siInstagram, siStripe, siUber, siWhatsapp, siYoutube } from "simple-icons";

/** A logo mark on a 24×24 grid, plus its brand colour (hex without #). */
export type Brand = { title: string; hex: string; path: string; /** wordmarks are wide and short: draw them bigger */ scale?: number };

// The flash-sale story is about no real company, so it gets a plain ticket mark.
const TICKET: Brand = {
  title: "Ticket",
  hex: "E8590C",
  path: "M3 5h18a1 1 0 0 1 1 1v3.6a2.4 2.4 0 0 0 0 4.8V18a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-3.6a2.4 2.4 0 0 0 0-4.8V6a1 1 0 0 1 1-1zm12 2.5v1.5h1.5V7.5zm0 3.25v2.5h1.5v-2.5zm0 4.25v1.5h1.5V15z",
};

/** Logos are from Simple Icons (CC0). They remain trademarks of their owners. */
const BRANDS: Record<string, Brand> = {
  "stripe-idempotency": siStripe,
  "whatsapp-offline-delivery": siWhatsapp,
  "youtube-upload-pipeline": siYoutube,
  "uber-nearby-drivers": { ...siUber, scale: 1.5 },
  "instagram-feed": siInstagram,
  "flash-sale-tickets": TICKET,
};

export const brandOf = (slug: string): Brand | undefined => BRANDS[slug];

export function BrandMark({ brand, size = 24, className }: { brand: Brand; size?: number; className?: string }) {
  size = Math.round(size * (brand.scale ?? 1));
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} role="img" aria-label={brand.title} className={className}>
      <path d={brand.path} fill={`#${brand.hex}`} fillRule="evenodd" />
    </svg>
  );
}

/** A soft tile behind the logo, tinted with the brand colour. */
export function BrandTile({ brand, size = 44 }: { brand: Brand; size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-2xl"
      style={{ width: size, height: size, background: `#${brand.hex}14`, boxShadow: `inset 0 0 0 1.5px #${brand.hex}40` }}
    >
      <BrandMark brand={brand} size={Math.round(size * (brand.scale ? 0.46 : 0.55))} />
    </span>
  );
}
