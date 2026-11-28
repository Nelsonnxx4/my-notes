interface BrandMarkProps {
  className?: string;
}

const signatureUrl = `url("${import.meta.env.BASE_URL}signature.svg")`;

const BrandMark: React.FC<BrandMarkProps> = ({ className = "h-7 w-7" }) => (
  <span
    aria-hidden="true"
    className={`inline-block shrink-0 ${className}`}
    style={{
      backgroundColor: "var(--app-text)",
      mask: `${signatureUrl} center / contain no-repeat`,
    }}
  />
);

export default BrandMark;
