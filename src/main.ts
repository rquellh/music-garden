/** The page's entry: starts the app with the real picture and sound. */
import { startApp } from './app.ts';
import { createSound } from './music/transport.ts';
import { createStage } from './world/stage.ts';

startApp({ createStage, createSound });
