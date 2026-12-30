import './app.css';
import { Button } from '@leverui/components';
import { render } from '@solidjs/web';

const root = document.getElementById('app');
if (!root) throw new Error('The Tailwind app has no root element.');

render(
  /** Mount a plain Button, a Button with Tailwind classes, and an element to compare with. */
  () => (
    <>
      <Button data-sample="plain">Save</Button>
      <Button data-sample="classes" class="rounded-full bg-emerald-600 px-8">
        Save
      </Button>
      <div data-sample="reference" class="rounded-full bg-emerald-600 px-8">
        Save
      </div>
    </>
  ),
  root,
);
