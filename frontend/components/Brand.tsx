import Image from "next/image";

export function BrandIcon() {
  return (
    <Image
      className="brandIcon"
      src="/stonary-symbol.png"
      width={54}
      height={40}
      loading="eager"
      alt=""
    />
  );
}

export function Wordmark() {
  return (
    <span className="stonaryMark">
      <BrandIcon />
      Stonary
    </span>
  );
}
