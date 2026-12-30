import { Button, Field, Input } from '@leverui/components';
import type { JSX } from '@solidjs/web';

/** Render a small form on the server and in the browser, with no stylesheet import. */
export default function App(): JSX.Element {
  return (
    <>
      <Field.Root>
        <Field.Label>Email</Field.Label>
        <Input type="email" />
      </Field.Root>
      <Button>Check email</Button>
    </>
  );
}
