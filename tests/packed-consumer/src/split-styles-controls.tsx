import {
  Avatar,
  AvatarGroup,
  Button,
  ButtonGroup,
  IconButton,
  InputGroup,
  NativeSelect,
  Pagination,
  Tabs,
} from '@leverui/components';
import { For } from 'solid-js';
import { type JSX } from '@solidjs/web';

export const portrait =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8'%3E%3Crect width='8' height='8' fill='%23888'/%3E%3C/svg%3E";

const people = ['Ada Lovelace', 'Grace Hopper', 'Alan Turing'];

/** Draw one small icon without an icon package. */
export function SampleIcon(): JSX.Element {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
    </svg>
  );
}

/** Show buttons in every variant beside an icon button. */
function Buttons(): JSX.Element {
  return (
    <div>
      <For each={['solid', 'subtle', 'surface', 'outline', 'ghost', 'plain'] as const}>
        {
          /** Render one button for each variant. */
          (variant) => <Button variant={variant}>{variant}</Button>
        }
      </For>
      <IconButton aria-label="Search" variant="outline">
        <SampleIcon />
      </IconButton>
    </div>
  );
}

/** Show page links built from icon buttons. */
function Pages(): JSX.Element {
  return (
    <Pagination.Root count={20} pageSize={2} defaultPage={1}>
      <ButtonGroup variant="ghost" size="sm">
        <Pagination.PrevTrigger
          asChild={
            /** Forward the previous page behavior to an icon button. */
            (getProps) => (
              <IconButton {...getProps()}>
                <SampleIcon />
              </IconButton>
            )
          }
        />
        <Pagination.Items
          render={
            /** Render one page link as an icon button. */
            (page, getProps) => <IconButton {...getProps()}>{page.value}</IconButton>
          }
        />
      </ButtonGroup>
    </Pagination.Root>
  );
}

/** Show the components a page uses directly, without overlays. */
export function SplitStylesControls(): JSX.Element {
  return (
    <section data-section="direct">
      <Buttons />
      <Tabs.Root defaultValue="members">
        <Tabs.List>
          <Tabs.Trigger value="members">Members</Tabs.Trigger>
          <Tabs.Trigger value="projects">Projects</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="members">Invite people and choose their roles.</Tabs.Content>
        <Tabs.Content value="projects">See each project.</Tabs.Content>
      </Tabs.Root>
      <NativeSelect.Root size="sm">
        <InputGroup startElement={<SampleIcon />}>
          <NativeSelect.Field placeholder="Select role">
            <option value="admin">Admin</option>
            <option value="user">User</option>
          </NativeSelect.Field>
        </InputGroup>
        <NativeSelect.Indicator />
      </NativeSelect.Root>
      <Pages />
      <AvatarGroup size="lg">
        <For each={people}>
          {
            /** Show one portrait and its fallback. */
            (name) => (
              <Avatar.Root>
                <Avatar.Fallback name={name} />
                <Avatar.Image src={portrait} />
              </Avatar.Root>
            )
          }
        </For>
      </AvatarGroup>
    </section>
  );
}
