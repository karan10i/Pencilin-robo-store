import { ApiError } from "../../src/api/client"; // the real one: the pages check for it

/** What the backend answers when it refuses something. */
export const refuse = (status: number, message: string): never => {
  throw new ApiError(status, message);
};
