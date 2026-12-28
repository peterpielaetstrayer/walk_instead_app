import Image from "next/image";

export function Shore() {
  return (
    <div className="shore" aria-hidden>
      <Image src="/shore.webp" width={1120} height={560} alt="" unoptimized loading="eager" fetchPriority="high" />
    </div>
  );
}

export function AppIconMark({ size = 48 }: { size?: number }) {
  return <Image src="/icons/icon.svg" alt="" width={size} height={size} unoptimized aria-hidden className="shrink-0" />;
}
