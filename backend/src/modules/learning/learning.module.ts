import { Module } from "@nestjs/common";
import { FacultyLearningController } from "./faculty-learning.controller";
import { FacultyTasksController } from "./faculty-tasks.controller";
import { LearningService } from "./learning.service";
import { StudentLearningController } from "./student-learning.controller";

@Module({
  controllers: [StudentLearningController, FacultyLearningController, FacultyTasksController],
  providers: [LearningService],
  exports: [LearningService],
})
export class LearningModule {}
