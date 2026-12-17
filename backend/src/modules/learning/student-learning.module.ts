import { Module } from "@nestjs/common";
import { LearningCoreModule } from "./learning-core.module";
import { StudentLearningController } from "./student-learning.controller";

@Module({
  imports: [LearningCoreModule],
  controllers: [StudentLearningController],
})
export class StudentLearningModule {}
