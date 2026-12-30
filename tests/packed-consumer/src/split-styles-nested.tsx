import {
  Avatar,
  Button,
  Code,
  Group,
  Input,
  Kbd,
  Link,
  List,
  Prose,
  Spinner,
  Tag,
} from '@leverui/components';
import { type JSX } from '@solidjs/web';
import { portrait, SampleIcon } from './split-styles-controls';

/** Show components placed inside other components. */
export function SplitStylesNested(): JSX.Element {
  return (
    <section data-section="nested">
      <Prose>
        <h2>Notes</h2>
        <p>
          Read the <Link href="#guide">guide</Link>, run <Code>pnpm build</Code>, then press{' '}
          <Kbd>Enter</Kbd>. Plain <a href="#plain">links</a> and <code>code</code> follow the prose.
        </p>
        <List.Root>
          <List.Item>First item</List.Item>
          <List.Item>Second item</List.Item>
        </List.Root>
        <ul>
          <li>Plain item</li>
        </ul>
      </Prose>
      <Button>
        <SampleIcon />
        With icon
        <Spinner />
      </Button>
      <Button loading>Saving</Button>
      <Group attached>
        <Input placeholder="Search" />
        <Button variant="outline">Go</Button>
      </Group>
      <Tag.Root>
        <Tag.StartElement>
          <Avatar.Root size="full">
            <Avatar.Fallback name="Ada Lovelace" />
            <Avatar.Image src={portrait} />
          </Avatar.Root>
        </Tag.StartElement>
        <Tag.Label>Ada</Tag.Label>
      </Tag.Root>
    </section>
  );
}
