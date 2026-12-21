import { Global, Module } from "@nestjs/common";
import { AccessService } from "./access.service";

/**
 * Shared session/access checks used by guards and feature services in both the
 * student API and the admin API. Global so feature modules do not need to
 * import it individually.
 */
@Global()
@Module({
  providers: [AccessService],
  exports: [AccessService],
})
export class AccessModule {}
