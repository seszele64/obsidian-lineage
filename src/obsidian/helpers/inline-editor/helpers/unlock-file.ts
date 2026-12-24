import { LineageView } from 'src/view/view';
import { releaseOwner, releasePlugin } from './lock-file';

export const unlockFile = (view: LineageView) => {
    releaseOwner(view);
};

export const unlockAllFiles = (plugin: object) => {
    releasePlugin(plugin);
};
