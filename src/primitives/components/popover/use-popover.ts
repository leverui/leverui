import * as popover from '@zag-js/popover';
import { type PropTypes, normalizeProps, useMachine } from '@zag-js/solid';
import { type Accessor, createMemo, createUniqueId } from 'solid-js';
import { useEnvironmentContext, useLocaleContext } from '../../providers/index';
import type { MaybeAccessor, Optional } from '../../types';
import { createOpenPlacement } from '../../positioning/open-placement';
import { runIfFn } from '../../utils/run-if-fn';

export type UsePopoverProps = Optional<Omit<popover.Props, 'dir' | 'getRootNode'>, 'id'>;
export type UsePopoverReturn = Accessor<popover.Api<PropTypes>>;

/** Create the popover state and return its API. */
export const usePopover = (props?: MaybeAccessor<UsePopoverProps>): UsePopoverReturn => {
  const id = createUniqueId();
  const locale = useLocaleContext();
  const environment = useEnvironmentContext();

  const openPlacement = createOpenPlacement();
  const machineProps = createMemo<popover.Props>(() => ({
    id,
    dir: locale().dir,
    getRootNode: environment().getRootNode,
    ...openPlacement.props(runIfFn(props)),
  }));

  const service = useMachine(popover.machine, machineProps);
  return openPlacement.connect(createMemo(() => popover.connect(service, normalizeProps)));
};
