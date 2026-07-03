export class Profiler {
  private startTime: number;
  private steps: { name: string, time: number }[] = [];
  private lastStepTime: number;

  constructor(private context: string) {
    this.startTime = performance.now();
    this.lastStepTime = this.startTime;
  }

  public step(name: string) {
    const now = performance.now();
    const duration = now - this.lastStepTime;
    this.steps.push({ name, time: duration });
    this.lastStepTime = now;
  }

  public end() {
    const now = performance.now();
    const totalDuration = now - this.startTime;
        /*
    console.log(`\n=== ⏱️ Profiling: ${this.context} ===`);
    this.steps.forEach(step => {
      console.log(`- ${step.name.padEnd(20)}: ${step.time.toFixed(2).padStart(6)} ms`);
    });
    console.log(`-----------------------------------`);
    console.log(`  Total Time          : ${totalDuration.toFixed(2).padStart(6)} ms\n`);
    */
  }
}
