import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/** Rate limits HTTP requests only (not WebSocket messages). */
@Injectable()
export class HttpThrottlerGuard extends ThrottlerGuard {
  protected async shouldSkip(context: ExecutionContext): Promise<boolean> {
    // Automated tests sign in hundreds of times from one address
    if (
      process.env.NODE_ENV === 'test' &&
      process.env.THROTTLE_DISABLED === 'true'
    )
      return true;
    return context.getType() !== 'http' || super.shouldSkip(context);
  }
}
