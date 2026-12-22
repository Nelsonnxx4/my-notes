import { ArrowRight } from "lucide-react";

export default function ForwardArrow({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <span aria-hidden="true" className={"arrow-relay " + className}>
      <ArrowRight size={size} />
      <ArrowRight size={size} />
    </span>
  );
}
