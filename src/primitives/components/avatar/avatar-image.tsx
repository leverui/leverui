import type { Assign } from '../../types';
import { mergeProps } from '../../utils/merge-part-props';
import { type HTMLProps, type PolymorphicProps, primitive } from '../factory';
import { avatarImageVisibility } from './avatar-image-visibility';
import { useAvatarContext } from './use-avatar-context';

export type AvatarImageBaseProps = PolymorphicProps<'img'>;
export type AvatarImageProps = Assign<HTMLProps<'img'>, AvatarImageBaseProps>;

/** Render the Avatar image, in the page while it loads and hidden once it has failed. */
export const AvatarImage = (props: AvatarImageProps) => {
  const context = useAvatarContext();
  const mergedProps = mergeProps(
    () => context().getImageProps(),
    /** Show the picture while it loads; the machine alone would hide it until then. */
    () => avatarImageVisibility(context().status, props),
    props,
  );
  return <primitive.img {...mergedProps} />;
};
