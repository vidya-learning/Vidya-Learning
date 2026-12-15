import { Module } from "@nestjs/common";
import { FacultyLearningController } from "./faculty-learning.controller";
import { LearningService } from "./learning.service";
import { StudentLearningController } from "./student-learning.controller";

@Module({
  controllers: [StudentLearningController, FacultyLearningController],
  providers: [LearningService],
  exports: [LearningService],
})
export class LearningModule {}
