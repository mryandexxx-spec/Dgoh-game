import { runCurrentShard } from './ci-focused-execution.mjs';
if(!process.env.CI_PLAN)throw Error('Missing focused worker plan');
await runCurrentShard(JSON.parse(process.env.CI_PLAN));
