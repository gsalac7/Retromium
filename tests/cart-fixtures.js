// Keep testing the full range of cart formats independently of the beginner course.
import { LESSONS as COURSE } from '../src/tutorials/index.js';
import { lesson as shmup } from '../src/tutorials/shmup.js';
import { lesson as platformer } from '../src/tutorials/platformer.js';
import { lesson as adventure } from '../src/tutorials/adventure.js';
import { lesson as rpg } from '../src/tutorials/rpg.js';
import { lesson as bricklight } from '../src/tutorials/bricklight.js';
import { lesson as tetrabyte } from '../src/tutorials/tetrabyte.js';
import { lesson as runner } from '../src/tutorials/neon-runner.js';
import { lesson as burrow } from '../src/tutorials/burrow.js';
import { lesson as lanternVale } from '../src/tutorials/lantern-vale.js';
import { lesson as starwell } from '../src/tutorials/starwell/index.js';
import { lesson as mrHat } from '../src/tutorials/mr-hat/index.js';

export const LESSONS = [...COURSE, shmup, platformer, adventure, rpg, bricklight, tetrabyte, runner, burrow, lanternVale, starwell, mrHat];
