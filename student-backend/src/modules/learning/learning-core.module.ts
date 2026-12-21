import { Module } from "@nestjs/common";
import { LearningService } from "./learning.service";

/** Shared learning domain service (student + faculty flows). */
@Module({
  providers: [LearningService],
  exports: [LearningService],
})
export class LearningCoreModule {}
