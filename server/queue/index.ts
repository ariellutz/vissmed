import { Queue, Worker, Job } from "bullmq";
import { isRedisEnabled } from "../redis";
import { logger } from "../logger";

const REDIS_URL = process.env.REDIS_URL;

function getConnection() {
  if (!REDIS_URL) return null;
  const url = new URL(REDIS_URL);
  return {
    host: url.hostname,
    port: parseInt(url.port) || 6379,
    password: url.password || undefined,
    maxRetriesPerRequest: null,
  };
}

const queues = new Map<string, Queue>();
const workers = new Map<string, Worker>();

export function getQueue(name: string): Queue | null {
  if (queues.has(name)) return queues.get(name)!;
  const connection = getConnection();
  if (!connection) return null;
  const queue = new Queue(name, { connection });
  queues.set(name, queue);
  return queue;
}

export function registerWorker(
  name: string,
  processor: (job: Job) => Promise<any>,
  concurrency = 3
): Worker | null {
  const connection = getConnection();
  if (!connection) return null;
  const worker = new Worker(name, processor, {
    connection,
    concurrency,
    removeOnComplete: { count: 100 },
    removeOnFail: { count: 50 },
  });
  worker.on("failed", (job, err) => {
    logger.error(`Job ${job?.id} in queue ${name} failed: ${err.message}`, "queue");
  });
  worker.on("completed", (job) => {
    logger.info(`Job ${job.id} in queue ${name} completed`, "queue");
  });
  workers.set(name, worker);
  return worker;
}

export async function addJob(queueName: string, data: any, opts?: { priority?: number; delay?: number }): Promise<string | null> {
  const queue = getQueue(queueName);
  if (!queue) return null;
  const job = await queue.add(queueName, data, {
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
    ...opts,
  });
  return job.id ?? null;
}

export async function getJobStatus(queueName: string, jobId: string): Promise<{ status: string; result?: any; error?: string } | null> {
  const queue = getQueue(queueName);
  if (!queue) return null;
  const job = await queue.getJob(jobId);
  if (!job) return null;
  const state = await job.getState();
  return {
    status: state,
    result: state === "completed" ? job.returnvalue : undefined,
    error: state === "failed" ? job.failedReason : undefined,
  };
}

export function isQueueAvailable(): boolean {
  return !!getConnection();
}

export async function shutdownQueues(): Promise<void> {
  for (const [name, worker] of workers) {
    await worker.close();
  }
  for (const [name, queue] of queues) {
    await queue.close();
  }
}
