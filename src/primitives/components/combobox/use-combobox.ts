import * as combobox from '@zag-js/combobox';
import { type PropTypes, normalizeProps, useMachine } from '@zag-js/solid';
import { type Accessor, createMemo, createUniqueId } from 'solid-js';
import { useEnvironmentContext, useLocaleContext } from '../../providers/index';
import type { MaybeAccessor, Optional } from '../../types';
import { createOpenPlacement } from '../../positioning/open-placement';
import { runIfFn } from '../../utils/run-if-fn';
import type { CollectionItem, ListCollection } from '../collection/index';
import { useFieldContext } from '../field/index';

export interface UseComboboxProps<T extends CollectionItem> extends Optional<
  Omit<combobox.Props<T>, 'collection' | 'dir' | 'getRootNode'>,
  'id'
> {
  /**
   * The collection of items
   */
  collection: ListCollection<T>;
}

export type UseComboboxReturn<T extends CollectionItem> = Accessor<combobox.Api<PropTypes, T>>;

/** Create the combobox state and return its API. */
export const useCombobox = <T extends CollectionItem>(
  props: MaybeAccessor<UseComboboxProps<T>>,
): UseComboboxReturn<T> => {
  const locale = useLocaleContext();
  const environment = useEnvironmentContext();
  const id = createUniqueId();
  const field = useFieldContext();

  const openPlacement = createOpenPlacement();
  const machineProps = createMemo(() => ({
    id,
    ids: {
      label: field?.().ids.label,
      input: field?.().ids.control,
    },
    disabled: field?.().disabled,
    readOnly: field?.().readOnly,
    required: field?.().required,
    invalid: field?.().invalid,
    dir: locale().dir,
    getRootNode: environment().getRootNode,
    ...openPlacement.props(runIfFn(props)),
  }));

  const service = useMachine(combobox.machine, machineProps);
  return openPlacement.connect(
    createMemo(() => combobox.connect<PropTypes, T>(service, normalizeProps)),
  );
};
