import { holdTransitionsWhileStylesLoad } from './transition-hold';

// Each built module that applies a component's styles imports this file, so it runs before a component mounts.
if (typeof document !== 'undefined') holdTransitionsWhileStylesLoad(document);
