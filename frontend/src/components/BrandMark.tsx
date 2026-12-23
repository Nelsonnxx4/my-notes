interface BrandMarkProps {
  className?: string;
}

const BrandMark: React.FC<BrandMarkProps> = ({ className = "h-7 w-7" }) => (
  <span
    aria-hidden="true"
    className={`inline-block shrink-0 bg-[var(--app-text)] mask-[url(/signature.svg)] mask-contain mask-center mask-no-repeat ${className}`}
  />
);

export default BrandMark;
