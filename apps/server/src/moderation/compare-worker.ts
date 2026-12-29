import { parentPort, workerData } from 'node:worker_threads';
import { compareWithEngine, type PlayedMatch } from './compare.ts';

parentPort?.postMessage(await compareWithEngine(workerData as PlayedMatch));
