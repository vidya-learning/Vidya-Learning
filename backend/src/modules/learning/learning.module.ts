import { Module } from "@nestjs/common";
import { FacultyLearningController } from "./faculty-learning.controller";
import { FacultyTasksController } from "./faculty-tasks.controller";
import { LearningCoreModule } from "./learning-core.module";
import { StudentLearningController } from "./student-learning.controller";

/** Legacy combined module used by the single-process `main.ts` entry point. */
@Module({
  imports: [LearningCoreModule],
  controllers: [StudentLearningController, FacultyLearningController, FacultyTasksController],
})
export class LearningModule {}
