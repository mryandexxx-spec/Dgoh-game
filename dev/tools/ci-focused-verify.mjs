import { verifyCurrentShards } from './ci-focused-execution.mjs';
if(!process.env.CI_PLAN||!process.env.CI_SHARD_PLAN)throw Error('Missing focused gate contract');
verifyCurrentShards(JSON.parse(process.env.CI_PLAN),JSON.parse(process.env.CI_SHARD_PLAN));
