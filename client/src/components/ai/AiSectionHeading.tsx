import type { ReactNode } from "react";

type AiSectionHeadingProps = {
  icon?: ReactNode;
  title: ReactNode;
  className?: string;
};

export function AiSectionHeading({
  icon,
  title,
  className = "flex items-center gap-2",
}: AiSectionHeadingProps) {
  return (
    <div className={className}>
      {icon}
      <p className="text-sm font-medium">{title}</p>
    </div>
  );
}
