import { type Accessor, createMemo, createSignal } from 'solid-js';

/** The content attribute that carries the placement a popup opened with. */
export const openPlacementAttribute = 'data-open-placement';
/** The content attribute that carries a popup's current placement. */
const placementAttribute = 'data-placement';

/** What the positioner hands to a custom position update. */
interface PositionUpdate {
  updatePosition: () => Promise<void>;
  floatingElement: HTMLElement | null;
}

/** The part of a popup's positioning options that runs each position update. */
interface UpdatablePositioning {
  updatePosition?: ((data: PositionUpdate) => void | Promise<void>) | undefined;
}

/** The part of a popup's API the opening placement is read from and added to. */
interface PlacedPopupApi {
  open: boolean;
  getContentProps: (...args: never[]) => object;
}

/** The placement one opening of a popup is held to. */
interface PlacementLock {
  /** How many position updates had finished when this opening began. */
  readonly updatesBefore: number;
  /** The first placement the positioner computed for this opening. */
  readonly placement: string | undefined;
}

/** The part of a popup's props that holds its positioning options. */
interface PositionedProps {
  positioning?: UpdatablePositioning | undefined;
}

/** Positioning options whose update reports when it has finished. */
interface ReportedPositioning {
  updatePosition: (data: PositionUpdate) => Promise<void>;
}

/** A popup's props once its positioning options report each finished update. */
type ReportedProps<Props extends PositionedProps> = Props & {
  positioning: NonNullable<Props['positioning']> & ReportedPositioning;
};

export interface OpenPlacement {
  /** Return a popup's props with positioning options that report each finished position update. */
  props: <Props extends PositionedProps>(props: Props | undefined) => ReportedProps<Props>;
  /** Return the popup's API with the opening placement added to its content props. */
  connect: <Api extends PlacedPopupApi>(api: Accessor<Api>) => Accessor<Api>;
}

/** Read the current placement from a popup's content props. */
function currentPlacement(api: PlacedPopupApi): string | undefined {
  const placement = (api.getContentProps() as Record<string, unknown>)[placementAttribute];
  return typeof placement === 'string' ? placement : undefined;
}

/**
 * Copy a popup's API, adding the opening placement to its content props.
 *
 * The placement is read when the content props are, so a change to it updates the content alone
 * and leaves everything else that reads the API as it is.
 */
function withOpenPlacement<Api extends PlacedPopupApi>(
  api: Api,
  placement: Accessor<string | undefined>,
): Api {
  return {
    ...api,
    /** Add the opening placement to the content props the popup computes. */
    getContentProps: (...args: Parameters<Api['getContentProps']>) => ({
      ...api.getContentProps(...args),
      [openPlacementAttribute]: placement(),
    }),
  };
}

/**
 * Track the placement a popup opens with.
 *
 * A popup starts each opening with the placement it was asked for, and the positioner may move it
 * to another side a frame later, or at any time while it stays open. An open animation chosen by
 * the current placement restarts at every such change. The opening placement is instead absent
 * until the positioner has finished its first update, then holds that first computed placement
 * until the popup closes, so an animation chosen by it starts once and never restarts.
 */
export function createOpenPlacement(): OpenPlacement {
  const [finishedUpdates, setFinishedUpdates] = createSignal(0);
  const reporting = new WeakMap<object, object>();
  let reportingDefault: UpdatablePositioning | undefined;

  /** Run the popup's position update, then count it as finished. */
  const reportedUpdate = (options: UpdatablePositioning | undefined) =>
    /** Run a custom update when the host supplied one, and the positioner's own otherwise. */
    async function updatePosition(data: PositionUpdate): Promise<void> {
      try {
        await (options?.updatePosition ? options.updatePosition(data) : data.updatePosition());
      } finally {
        setFinishedUpdates(
          /** Count one more finished update. */
          (count) => count + 1,
        );
      }
    };

  /** Reuse one reporting copy per options object, so its identity changes only when the host's does. */
  const positioning = <Options extends UpdatablePositioning>(
    options: Options | undefined,
  ): Options => {
    if (!options) {
      reportingDefault ??= { updatePosition: reportedUpdate(undefined) };
      return reportingDefault as Options;
    }
    const known = reporting.get(options);
    if (known) return known as Options;
    const created = { ...options, updatePosition: reportedUpdate(options) };
    reporting.set(options, created);
    return created;
  };

  /** Hold the first placement computed after each opening, and add it to the content props. */
  const connect = <Api extends PlacedPopupApi>(api: Accessor<Api>): Accessor<Api> => {
    const lock = createMemo<PlacementLock>(
      /** Start a new lock while closed, and fill it at the first update that finishes once open. */
      (previous) => {
        const updates = finishedUpdates();
        const popup = api();
        if (!popup.open || !previous) return { updatesBefore: updates, placement: undefined };
        if (previous.placement !== undefined || updates === previous.updatesBefore) return previous;
        const placement = currentPlacement(popup);
        return placement === undefined ? previous : { ...previous, placement };
      },
    );
    /** Read the placement this opening is held to. */
    const openPlacement = (): string | undefined => lock().placement;
    return createMemo(
      /** Rebuild the API only when the popup's own state changes. */
      () => withOpenPlacement(api(), openPlacement),
    );
  };

  /** Keep every prop the host passed, and replace only the positioning options. */
  const props = <Props extends PositionedProps>(
    hostProps: Props | undefined,
  ): ReportedProps<Props> =>
    ({ ...hostProps, positioning: positioning(hostProps?.positioning) }) as ReportedProps<Props>;

  return { props, connect };
}
