import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';

import { providerHealthManager } from './ProviderHealthManager';
import { providerRegistry } from './ProviderRegistry';
import { logger } from '../utils/Logger';

export type TaskFn = () => Promise<void> | void;

export interface Task {
  id: string;
  name: string;
  execute: TaskFn;
  priority?: number;
  intervalMs?: number; // Optional recurring interval
}

export class BackgroundScheduler {
  private queue: Task[] = [];
  private isRunning = false;
  
  // Idle detection
  private lastActivityTime = Date.now();
  private readonly IDLE_THRESHOLD_MS = 30 * 1000; // 30 seconds
  private idleCheckInterval: NodeJS.Timeout | null = null;
  
  constructor() {
    this.startIdleDetector();
  }
  
  public reportActivity() {
    this.lastActivityTime = Date.now();
  }

  public enqueue(task: Task) {
    this.queue.push(task);
    this.queue.sort((a, b) => (b.priority || 0) - (a.priority || 0));
  }

  private startIdleDetector() {
    if (this.idleCheckInterval) return;
    
    this.idleCheckInterval = setInterval(() => {
      if (this.isIdle() && !this.isRunning && this.queue.length > 0) {
        this.processQueue();
      }
    }, 5000);
  }

  private isIdle(): boolean {
    return Date.now() - this.lastActivityTime > this.IDLE_THRESHOLD_MS;
  }

  private async processQueue() {
    this.isRunning = true;
    
    // We only process one task at a time, then re-check idle state
    while (this.queue.length > 0) {
      if (!this.isIdle()) {
        logger.info('[BackgroundScheduler] Activity detected, pausing task queue.');
        break;
      }
      
      const task = this.queue.shift();
      if (!task) break;

      try {
        await task.execute();
      } catch (err) {
        logger.error(`[BackgroundScheduler] Task ${task.name} failed:`, err);
      }

      // If it's a recurring task, re-enqueue it with a delay
      if (task.intervalMs) {
        setTimeout(() => {
          this.enqueue(task);
        }, task.intervalMs);
      }
    }
    
    this.isRunning = false;
  }
}

export const backgroundScheduler = new BackgroundScheduler();



export function scheduleHealthMonitor() {
  backgroundScheduler.enqueue({
    id: 'health-monitor',
    name: 'Provider Health Monitor',
    priority: 20, // High priority
    intervalMs: 5 * 60 * 1000, // Run every 5 minutes
    execute: async () => {
      const providers = providerRegistry.list();
      for (const id of providers) {
        const health = providerHealthManager.getHealth(id);
        
        // Only ping if DEAD or BLOCKED (and block time has expired)
        if (health.state === 'DEAD' || (health.state === 'BLOCKED' && health.disabledUntil && Date.now() > health.disabledUntil)) {
          logger.info(`[HealthMonitor] Pinging dead/blocked provider: ${id}`);
          const provider = providerRegistry.get(id);
          const result = await provider.healthCheck();
          
          if (result.status === 'healthy') {
            providerHealthManager.revive(id);
          }
        }
      }
    }
  });
}
