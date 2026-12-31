import type { LoadStatus } from '@zag-js/avatar';

/** What an image part is given to load. */
export interface AvatarImageSource {
  readonly src?: unknown;
  readonly srcset?: unknown;
}

/** The attributes that show or hide the picture. */
export interface AvatarImageVisibility {
  readonly hidden: boolean;
  readonly 'data-state': 'hidden' | 'visible';
}

/**
 * Decide whether the picture is hidden.
 *
 * A loading picture stays in the page, where the styles lay it over the fallback. The browser
 * then paints it the moment it arrives, so a page rendered on the server does not wait for the
 * component's script to show it. A picture that failed is hidden. So is a loading image given no
 * source: it has nothing to show, and a caller that renders its own element may set the source
 * there, where only the browser's load report can confirm it.
 */
export function isAvatarImageHidden(status: LoadStatus, source: AvatarImageSource): boolean {
  if (status === 'loaded') return false;
  if (status === 'error') return true;
  return !source.src && !source.srcset;
}

/** Read the attributes that show or hide the picture for a loading status. */
export function avatarImageVisibility(
  status: LoadStatus,
  source: AvatarImageSource,
): AvatarImageVisibility {
  const hidden = isAvatarImageHidden(status, source);
  return { hidden, 'data-state': hidden ? 'hidden' : 'visible' };
}
