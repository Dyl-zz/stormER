import { STATE, STATE_DETAIL, type ExecutionState } from "../copy/states";

type StatePillProps = {
  state: ExecutionState;
  detail?: string | null;
};

export function StatePill({ state, detail }: StatePillProps) {
  return (
    <span className={`state-pill state-${state}`} title={detail ?? STATE_DETAIL[state] ?? undefined}>
      {STATE[state]}
    </span>
  );
}
