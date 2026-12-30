import { type Accessor, createRoot, createSignal, flush } from 'solid-js';
import { expect, it, vi } from 'vitest';
import { createOpenPlacement, openPlacementAttribute } from './open-placement';

/** A popup whose open state and current placement the test sets. */
interface TestPopup {
  setOpen: (open: boolean) => void;
  setPlacement: (placement: string | undefined) => void;
  /** Run one position update through the reported positioning options. */
  update: () => Promise<void>;
  /** Read the opening placement from the connected content props. */
  openPlacement: () => unknown;
  /** Read the connected API object. */
  api: () => object;
  dispose: () => void;
}

/** Resolve at once, as a positioner's own update does. */
async function positionerUpdate(): Promise<void> {}

/** Read the opening placement from a connected popup's content props. */
function readOpenPlacement(api: Accessor<{ getContentProps: () => object }>): unknown {
  flush();
  return (api().getContentProps() as Record<string, unknown>)[openPlacementAttribute];
}

/** Connect a popup that starts closed with no placement. */
function createTestPopup(): TestPopup {
  return createRoot(
    /** Keep the signals and memos alive until the test disposes them. */
    (dispose) => {
      const [open, setOpen] = createSignal(false);
      const [placement, setPlacement] = createSignal<string | undefined>(undefined);
      const tracked = createOpenPlacement();
      const { positioning } = tracked.props(undefined);
      const api = tracked.connect(
        /** Shape the state like a popup's connected API. */
        () => ({
          open: open(),
          /** Carry the current placement as a popup's content props do. */
          getContentProps: () => ({ 'data-placement': placement(), role: 'menu' }),
        }),
      );
      return {
        setOpen,
        setPlacement,
        /** Run the update the positioner would run. */
        update: async () => {
          await positioning.updatePosition({
            updatePosition: positionerUpdate,
            floatingElement: null,
          });
        },
        /** Read the attribute after pending updates have applied. */
        openPlacement: () => readOpenPlacement(api),
        /** Read the API after pending updates have applied. */
        api: () => {
          flush();
          return api();
        },
        dispose,
      };
    },
  );
}

/** Hold the first computed placement from the first finished update until the popup closes. */
async function verifiesLock(): Promise<void> {
  const popup = createTestPopup();
  popup.setOpen(true);
  popup.setPlacement('right-start');
  expect(popup.openPlacement()).toBeUndefined();

  popup.setPlacement('left-start');
  await popup.update();
  expect(popup.openPlacement()).toBe('left-start');

  popup.setPlacement('right-start');
  await popup.update();
  expect(popup.openPlacement()).toBe('left-start');

  popup.setOpen(false);
  expect(popup.openPlacement()).toBeUndefined();

  popup.setOpen(true);
  expect(popup.openPlacement()).toBeUndefined();
  await popup.update();
  expect(popup.openPlacement()).toBe('right-start');
  popup.dispose();
}

it('holds the first computed placement of each opening', verifiesLock);

/** Wait for a placement when the positioner finished before it had one to report. */
async function verifiesMissingPlacement(): Promise<void> {
  const popup = createTestPopup();
  popup.setOpen(true);
  await popup.update();
  expect(popup.openPlacement()).toBeUndefined();

  popup.setPlacement('top');
  await popup.update();
  expect(popup.openPlacement()).toBe('top');
  popup.dispose();
}

it('waits until the positioner reports a placement', verifiesMissingPlacement);

/** Leave the API as it is when the opening placement arrives, so the content alone updates. */
async function verifiesStableApi(): Promise<void> {
  const popup = createTestPopup();
  popup.setOpen(true);
  popup.setPlacement('bottom');
  const before = popup.api();

  await popup.update();

  expect(popup.openPlacement()).toBe('bottom');
  expect(popup.api()).toBe(before);
  popup.dispose();
}

it('does not rebuild the API when the opening placement arrives', verifiesStableApi);

/** Ignore an update that finishes while the popup is closed. */
async function verifiesClosedUpdate(): Promise<void> {
  const popup = createTestPopup();
  popup.setPlacement('bottom');
  await popup.update();
  popup.setOpen(true);
  expect(popup.openPlacement()).toBeUndefined();
  popup.dispose();
}

it('does not count an update from before the popup opened', verifiesClosedUpdate);

/** Keep the host's own update, its other options, and one copy per options object. */
async function verifiesHostOptions(): Promise<void> {
  const tracked = createOpenPlacement();
  const hostUpdate = vi.fn(positionerUpdate);
  const options = { gutter: 2, updatePosition: hostUpdate };
  const reported = tracked.props({ id: 'menu', positioning: options });
  const data = { updatePosition: vi.fn(positionerUpdate), floatingElement: null };

  await reported.positioning.updatePosition(data);

  expect(reported.id).toBe('menu');
  expect(reported.positioning.gutter).toBe(2);
  expect(hostUpdate).toHaveBeenCalledWith(data);
  expect(data.updatePosition).not.toHaveBeenCalled();
  expect(tracked.props({ positioning: options }).positioning).toBe(reported.positioning);
  expect(tracked.props(undefined).positioning).toBe(tracked.props({}).positioning);
}

it('keeps the host positioning options and update', verifiesHostOptions);

/** Count an update as finished even when the host's update fails. */
async function verifiesFailedUpdate(): Promise<void> {
  const popup = createRoot(
    /** Connect a popup whose host update always fails. */
    (dispose) => {
      const [open, setOpen] = createSignal(false);
      const tracked = createOpenPlacement();
      const { positioning } = tracked.props({
        positioning: {
          /** Fail as a host's own update might. */
          updatePosition: async () => {
            throw new Error('failed');
          },
        },
      });
      const api = tracked.connect(
        /** Report a fixed placement. */
        () => ({
          open: open(),
          /** Carry a placement that never changes. */
          getContentProps: () => ({ 'data-placement': 'bottom' }),
        }),
      );
      return { setOpen, positioning, api, dispose };
    },
  );
  popup.setOpen(true);
  flush();
  await expect(
    popup.positioning.updatePosition({ updatePosition: positionerUpdate, floatingElement: null }),
  ).rejects.toThrow('failed');
  expect(readOpenPlacement(popup.api)).toBe('bottom');
  popup.dispose();
}

it('counts an update that failed', verifiesFailedUpdate);
