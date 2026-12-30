/**
 * List the component hooks on the page: the `dialog` of `lui-dialog__content` and of
 * `data-lui-dialog-css`. This function runs inside the browser page.
 */
export function readPageHooks() {
  const classHook = /^lui-([A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)/;
  const attributeHook = /^data-lui-([a-z-]+)-css$/;
  const hooks = new Set();
  for (const element of document.querySelectorAll('*')) {
    for (const name of element.classList) {
      const hook = classHook.exec(name)?.[1];
      if (hook) hooks.add(hook);
    }
    for (const { name } of element.attributes) {
      const hook = attributeHook.exec(name)?.[1];
      if (hook) hooks.add(hook);
    }
  }
  return [...hooks];
}

/**
 * Open the first closed control in the example, such as a menu or a dialog trigger, and say
 * whether there was one. This function runs inside the browser page.
 */
export function openFirstClosedControl() {
  const control = document.querySelector('#storybook-root [aria-expanded="false"]:not([disabled])');
  if (!control) return false;
  control.click();
  return true;
}

/** Say whether the example has rendered. This function runs inside the browser page. */
export function exampleHasRendered() {
  return (document.querySelector('#storybook-root')?.childElementCount ?? 0) > 0;
}
