import { Module } from "@nestjs/common";
import { FacultyLearningController } from "./faculty-learning.controller";
import { FacultyTasksController } from "./faculty-tasks.controller";
import { LearningCoreModule } from "./learning-core.module";

@Module({
  imports: [LearningCoreModule],
  controllers: [FacultyLearningController, FacultyTasksController],
})
export class StaffLearningModule {}
