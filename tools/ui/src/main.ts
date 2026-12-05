// AuraUIPreact bundle entry (phase B2): the typed panel layer behind the
// AuraUI seam. IIFE build attaches window.AuraUIPreact; the workshop page
// guards on its presence, so without the bundle everything stays legacy.
import { inspectPart, mountInspector } from './inspector';
import { mountStepList } from './steps';

export { inspectPart, mountInspector, mountStepList };
