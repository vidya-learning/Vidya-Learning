import { Module } from "@nestjs/common";
import { AdminContentClient } from "./admin-content.client";

@Module({
  providers: [AdminContentClient],
  exports: [AdminContentClient],
})
export class AdminContentClientModule {}
