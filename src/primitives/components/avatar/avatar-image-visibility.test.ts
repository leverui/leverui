import { describe, expect, it } from 'vitest';
import { avatarImageVisibility, isAvatarImageHidden } from './avatar-image-visibility';

const picture = { src: '/portrait.webp' };

describe('isAvatarImageHidden', () => {
  it('shows a picture while it loads, so the browser can paint it as it arrives', () => {
    expect(isAvatarImageHidden('loading', picture)).toBe(false);
    expect(isAvatarImageHidden('loading', { srcset: '/portrait.webp 2x' })).toBe(false);
  });

  it('shows a loaded picture', () => {
    expect(isAvatarImageHidden('loaded', picture)).toBe(false);
    expect(isAvatarImageHidden('loaded', {})).toBe(false);
  });

  it('hides a picture that failed', () => {
    expect(isAvatarImageHidden('error', picture)).toBe(true);
  });

  it('hides a loading image that was given nothing to load', () => {
    expect(isAvatarImageHidden('loading', {})).toBe(true);
    expect(isAvatarImageHidden('loading', { src: '' })).toBe(true);
  });
});

describe('avatarImageVisibility', () => {
  it('names the state after whether the picture is hidden', () => {
    expect(avatarImageVisibility('loading', picture)).toEqual({
      hidden: false,
      'data-state': 'visible',
    });
    expect(avatarImageVisibility('error', picture)).toEqual({
      hidden: true,
      'data-state': 'hidden',
    });
  });
});
