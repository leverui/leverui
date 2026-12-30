import * as hoverCard from '@zag-js/hover-card';
import { type PropTypes, normalizeProps, useMachine } from '@zag-js/solid';
import { type Accessor, createMemo, createUniqueId } from 'solid-js';
import { useEnvironmentContext, useLocaleContext } from '../../providers/index';
import type { MaybeAccessor, Optional } from '../../types';
import { createOpenPlacement } from '../../positioning/open-placement';
import { runIfFn } from '../../utils/run-if-fn';

export type UseHoverCardProps = Optional<Omit<hoverCard.Props, 'dir' | 'getRootNode'>, 'id'>;
export type UseHoverCardReturn = Accessor<hoverCard.Api<PropTypes>>;

/** Create the hover card state and return its API. */
export const useHoverCard = (props?: MaybeAccessor<UseHoverCardProps>): UseHoverCardReturn => {
  const locale = useLocaleContext();
  const environment = useEnvironmentContext();
  const id = createUniqueId();

  const openPlacement = createOpenPlacement();
  const machineProps = createMemo<hoverCard.Props>(() => ({
    id,
    dir: locale().dir,
    getRootNode: environment().getRootNode,
    ...openPlacement.props(runIfFn(props)),
  }));

  const service = useMachine(hoverCard.machine, machineProps);
  return openPlacement.connect(createMemo(() => hoverCard.connect(service, normalizeProps)));
};
