import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { FacultyStudyMaterialsController } from "./faculty-study-materials.controller";
import { PdfViewGuard } from "./pdf-view.guard";
import { StudentStudyMaterialsController } from "./student-study-materials.controller";
import { StudyMaterialsService } from "./study-materials.service";

/** Legacy combined module used by the single-process `main.ts` entry point. */
@Module({
  imports: [ConfigModule],
  controllers: [StudentStudyMaterialsController, FacultyStudyMaterialsController],
  providers: [StudyMaterialsService, PdfViewGuard],
  exports: [StudyMaterialsService],
})
export class StudyMaterialsModule {}
