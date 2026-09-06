type PillProps = {
  children: string;
  tone?: "default" | "accent" | "alarm";
};

export function Pill({ children, tone = "default" }: PillProps) {
  return <span className={`pill pill-${tone}`}>{children}</span>;
}
