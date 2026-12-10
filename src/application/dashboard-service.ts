import { ProgressAnalyzer } from './progress-analyzer'
import type { MeasurementRepository, WorkoutRepository } from './repositories'

export class DashboardService {
  constructor(
    private readonly workouts: WorkoutRepository,
    private readonly measurements: MeasurementRepository,
    private readonly analyzer = new ProgressAnalyzer(),
  ) {}

  async read(now = new Date()) {
    const [workouts, measurements] = await Promise.all([
      this.workouts.listCompleted(),
      this.measurements.list(),
    ])
    return this.analyzer.analyze(workouts, measurements, now)
  }
}
