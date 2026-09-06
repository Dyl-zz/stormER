import { Pill } from "./Pill";

type TrustMarkProps = { label: string };

export function TrustMark({ label }: TrustMarkProps) {
  return <Pill>{label}</Pill>;
}
