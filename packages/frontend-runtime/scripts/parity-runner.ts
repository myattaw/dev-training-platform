// The application page of check-parity.ts: the preview's module runner, without the preview frame.
import { installModuleRunner } from '../src/preview/modules';

installModuleRunner((err) => console.error(err));
