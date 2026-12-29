import * as datePicker from '@zag-js/date-picker';
import { type PropTypes, normalizeProps, useMachine } from '@zag-js/solid';
import { type Accessor, createMemo, createUniqueId } from 'solid-js';
import { useEnvironmentContext, useLocaleContext } from '../../providers/index';
import type { MaybeAccessor, Optional } from '../../types';
import { createOpenPlacement } from '../../positioning/open-placement';
import { runIfFn } from '../../utils/run-if-fn';

export type UseDatePickerProps = Optional<Omit<datePicker.Props, 'dir' | 'getRootNode'>, 'id'>;
export type UseDatePickerReturn = Accessor<datePicker.Api<PropTypes>>;

/** Create the date picker state and return its API. */
export const useDatePicker = (props?: MaybeAccessor<UseDatePickerProps>): UseDatePickerReturn => {
  const id = createUniqueId();
  const locale = useLocaleContext();
  const environment = useEnvironmentContext();

  const openPlacement = createOpenPlacement();
  const machineProps = createMemo<datePicker.Props>(() => ({
    id,
    dir: locale().dir,
    locale: locale().locale,
    getRootNode: environment().getRootNode,
    ...openPlacement.props(runIfFn(props)),
  }));

  const service = useMachine(datePicker.machine, machineProps);
  return openPlacement.connect(createMemo(() => datePicker.connect(service, normalizeProps)));
};
