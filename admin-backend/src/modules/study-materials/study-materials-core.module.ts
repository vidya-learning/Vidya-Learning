import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { PdfViewGuard } from "./pdf-view.guard";
import { StudyMaterialsService } from "./study-materials.service";

@Module({
  imports: [ConfigModule],
  providers: [StudyMaterialsService, PdfViewGuard],
  exports: [StudyMaterialsService, PdfViewGuard],
})
export class StudyMaterialsCoreModule {}
