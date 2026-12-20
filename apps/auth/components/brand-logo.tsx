import Image from "next/image";
import primaryLogo from "@sdwa/tokens/logos/wcosd-primary-on-light.svg";

/**
 * The WCoSD primary logo for page headers. Harry's rule: use the primary
 * logo whenever possible; minimum 24px tall on screen.
 */
export function BrandLogo({ className }: { className?: string }) {
  return (
    <Image
      src={primaryLogo}
      alt="Woodworking Community of San Diego"
      priority
      className={className ?? "h-20 w-auto"}
    />
  );
}
