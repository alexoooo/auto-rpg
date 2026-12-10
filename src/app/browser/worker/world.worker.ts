import { serve, type Port } from "./serve.ts";

/**
 * The world's worker (`serve`): its scope is its port to the page that made it (`openWorld`, `client.ts`).
 * The type check reads a worker's scope as a window's, which posts to an origin where a worker's
 * scope posts with what it transfers, so the scope is named here as the port it is.
 */
serve(self as Port, () => self.close());
